import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../lib/AuthProvider'
import { supabase } from '../../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import { JOB_STATUS, APPLICATION_STATUS, DASHBOARD_LIMITS, viewedJobsKey } from '../../lib/constants'
import DashboardIcon from './DashboardIcon'
import StatCard from './StatCard'
import RecentApplications from './RecentApplications'
import ProfileChecklist from './ProfileChecklist'
import RecommendedJobs from './RecommendedJobs'
import SavedJobsPanel from './SavedJobsPanel'

const JOB_COLUMNS = 'id, title, companies(name), city, country, is_remote, work_mode, experience_level, job_type, salary_min, salary_max'

function capitalizeName(name, locale, fallback) {
  if (!name) return fallback
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1)
}

function readViewedJobs(profileId) {
  if (!profileId) return new Set()
  try {
    return new Set(JSON.parse(localStorage.getItem(viewedJobsKey(profileId)) || '[]'))
  } catch {
    return new Set()
  }
}

const normalize = (value) => value?.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

const MATCH_WEIGHTS = { level: 3, city: 2, remote: 1 }

export default function CandidateDashboardView() {
  const { profile } = useAuth()
  const { t, i18n } = useTranslation()
  const profileId = profile?.id
  const experienceLevel = profile?.experience_level
  const profileCity = profile?.city
  const jobsLink = experienceLevel ? `/job-board?experience_level=${encodeURIComponent(experienceLevel)}` : '/job-board'
  const searchLabel = experienceLevel ? t('dashboard.candidate.search_jobs_matched') : t('dashboard.candidate.search_jobs')

  const [counts, setCounts] = useState({ applications: 0, viewed: 0, thisWeek: 0, inProgress: 0 })
  const [appliedIds, setAppliedIds] = useState(() => new Set())
  const [applications, setApplications] = useState([])
  const [recommendedJobs, setRecommendedJobs] = useState([])
  const [savedJobs, setSavedJobs] = useState(new Set())
  const [savedRows, setSavedRows] = useState([])
  const [viewedJobs, setViewedJobs] = useState(() => readViewedJobs(profileId))

  const [statsLoading, setStatsLoading] = useState(true)
  const [applicationsLoading, setApplicationsLoading] = useState(true)
  const [jobsLoading, setJobsLoading] = useState(true)

  const [statsError, setStatsError] = useState(false)
  const [applicationsError, setApplicationsError] = useState(false)
  const [jobsError, setJobsError] = useState(false)

  const pendingSaveRef = useRef(new Set())
  const controllersRef = useRef({ all: null, stats: null, applications: null, jobs: null })

  const stats = { ...counts, saved: savedJobs.size }

  const loadSection = useCallback(async (section = 'all') => {
    if (!profileId) return

    if (section === 'all') {
      Object.values(controllersRef.current).forEach((c) => c?.abort())
    } else {
      controllersRef.current[section]?.abort()
    }

    const controller = new AbortController()
    controllersRef.current[section] = controller
    const { signal } = controller

    const loadStats = section === 'all' || section === 'stats'
    const loadApps = section === 'all' || section === 'applications'
    const loadJobs = section === 'all' || section === 'jobs'

    if (loadStats) {
      setStatsLoading(true)
      setStatsError(false)
    }
    if (loadApps) {
      setApplicationsLoading(true)
      setApplicationsError(false)
    }
    if (loadJobs) {
      setJobsLoading(true)
      setJobsError(false)
    }

    try {
      let jobsQuery = supabase
        .from('jobs')
        .select(JOB_COLUMNS)
        .eq('status', JOB_STATUS.active)
        .order('created_at', { ascending: false })
        .limit(DASHBOARD_LIMITS.jobs * 5)
        .abortSignal(signal)

      const [allApps, recentApps, saved, jobs] = await Promise.all([
        loadStats || loadJobs
          ? supabase.from('applications').select('job_id, status, created_at').eq('candidate_id', profileId).abortSignal(signal)
          : Promise.resolve(null),
        loadApps
          ? supabase
              .from('applications')
              .select('id, status, created_at, jobs(id, title, companies(name)), interviews(status)')
              .eq('candidate_id', profileId)
              .order('created_at', { ascending: false })
              .limit(Math.max(DASHBOARD_LIMITS.applications, 6))
              .abortSignal(signal)
          : Promise.resolve(null),
        loadStats || loadJobs
          ? supabase
              .from('saved_jobs')
              .select('job_id, jobs(id, title, city, country, salary_min, salary_max, companies(name))')
              .eq('candidate_id', profileId)
              .order('created_at', { ascending: false })
              .abortSignal(signal)
          : Promise.resolve(null),
        loadJobs ? jobsQuery : Promise.resolve(null),
      ])

      if (signal.aborted) return

      if (loadStats && allApps && saved) {
        const hasError = Boolean(allApps.error || saved.error)
        setStatsError(hasError)
        if (!allApps.error) {
          const appRows = allApps.data || []
          const weekCutoff = Date.now() - 7 * 86400000
          setAppliedIds(new Set(appRows.map((a) => a.job_id)))
          setCounts({
            applications: appRows.length,
            viewed: appRows.filter(
              (a) => a.status === APPLICATION_STATUS.viewed || a.status === APPLICATION_STATUS.accepted
            ).length,
            thisWeek: appRows.filter(
              (a) => a.created_at && new Date(a.created_at).getTime() >= weekCutoff
            ).length,
            inProgress: appRows.filter(
              (a) => a.status !== APPLICATION_STATUS.rejected && a.status !== APPLICATION_STATUS.expired
            ).length,
          })
        }
        if (!saved.error) {
          setSavedJobs(new Set((saved.data || []).map((item) => item.job_id)))
          setSavedRows(saved.data || [])
        }
      }

      if (loadApps && recentApps) {
        setApplicationsError(Boolean(recentApps.error))
        if (!recentApps.error) {
          setApplications(recentApps.data || [])
        }
      }

      if (loadJobs && jobs) {
        setJobsError(Boolean(jobs.error))
        if (!jobs.error) {
          const appliedIds = new Set((allApps?.data || []).map((a) => a.job_id))
          const savedIds = new Set((saved?.data || []).map((s) => s.job_id))
          const cityKey = normalize(profileCity)
          const enriched = (jobs.data || [])
            .filter((j) => !appliedIds.has(j.id) && !savedIds.has(j.id))
            .map((job) => {
              const reasons = []
              if (experienceLevel && job.experience_level === experienceLevel) reasons.push('level')
              if (cityKey && normalize(job.city) === cityKey) reasons.push('city')
              if (job.work_mode === 'remote' || job.is_remote) reasons.push('remote')
              const matchScore = reasons.reduce((sum, r) => sum + MATCH_WEIGHTS[r], 0)
              return { ...job, matchReasons: reasons, matchScore }
            })
            .sort((a, b) => b.matchScore - a.matchScore)
          const relevant = enriched.filter((j) => j.matchReasons.some((r) => r !== 'remote'))
          setRecommendedJobs((relevant.length ? relevant : enriched).slice(0, DASHBOARD_LIMITS.jobs))
        }
      }

      if (section === 'all') {
        setViewedJobs(readViewedJobs(profileId))
      }
    } catch {
      if (signal.aborted) return
      if (loadStats) setStatsError(true)
      if (loadApps) setApplicationsError(true)
      if (loadJobs) setJobsError(true)
    } finally {
      if (!signal.aborted) {
        if (loadStats) setStatsLoading(false)
        if (loadApps) setApplicationsLoading(false)
        if (loadJobs) setJobsLoading(false)
      }
    }
  }, [profileId, experienceLevel, profileCity])

  useEffect(() => {
    loadSection('all')
    const controllers = controllersRef.current
    return () => Object.values(controllers).forEach((c) => c?.abort())
  }, [loadSection])

  const toggleSavedJob = async (event, jobId) => {
    event.preventDefault()
    event.stopPropagation()
    if (!profileId || pendingSaveRef.current.has(jobId)) return

    pendingSaveRef.current.add(jobId)
    const wasSaved = savedJobs.has(jobId)

    const updateSet = (shouldSave) =>
      setSavedJobs((current) => {
        const next = new Set(current)
        if (shouldSave) next.add(jobId)
        else next.delete(jobId)
        return next
      })

    updateSet(!wasSaved)

    const result = wasSaved
      ? await supabase.from('saved_jobs').delete().match({ candidate_id: profileId, job_id: jobId })
      : await supabase
          .from('saved_jobs')
          .upsert({ candidate_id: profileId, job_id: jobId }, { onConflict: 'candidate_id,job_id', ignoreDuplicates: true })

    if (result.error) {
      updateSet(wasSaved)
    }

    pendingSaveRef.current.delete(jobId)
  }

  const savedPreview = savedRows.filter((r) => r.jobs && savedJobs.has(r.job_id)).slice(0, 3)

  return (
    <div className="candidate-dashboard">
      <header className="candidate-dashboard__welcome">
        <div>
          <h1>
            {t('dashboard.candidate.welcome', {
              name: capitalizeName(profile?.first_name, i18n.language, t('dashboard.candidate.default_name', 'Candidat')),
            })}
          </h1>
        </div>
        <Link to={jobsLink} className="candidate-dashboard__search-button">
          <DashboardIcon name="search" size={17} />
          {searchLabel}
        </Link>
      </header>

      <section className="candidate-dashboard__stats" aria-label={t('dashboard.stats.aria_label', 'Statistici')}>
        <StatCard
          icon="applications"
          label={t('dashboard.stats.applications_submitted', { count: stats.applications })}
          meta={
            counts.thisWeek > 0
              ? t('dashboard.stats.this_week', { count: counts.thisWeek })
              : counts.inProgress > 0
                ? t('dashboard.stats.in_progress', { count: counts.inProgress })
                : ''
          }
          value={stats.applications}
          loading={statsLoading}
          actionTo="/applications"
        />
        <StatCard
          icon="eye"
          label={t('dashboard.stats.applications_viewed', { count: stats.viewed })}
          meta={stats.applications > 0 ? t('dashboard.stats.view_rate', { rate: Math.round((stats.viewed / stats.applications) * 100) }) : ''}
          value={stats.viewed}
          loading={statsLoading}
          actionTo="/applications?status=vizualizata"
        />
        <StatCard
          icon="bookmark"
          label={t('dashboard.stats.jobs_saved', { count: stats.saved })}
          meta={(() => {
            const notApplied = [...savedJobs].filter((id) => !appliedIds.has(id)).length
            return notApplied > 0 ? t('dashboard.stats.not_applied', { count: notApplied }) : ''
          })()}
          value={stats.saved}
          loading={statsLoading}
          actionTo="/saved-jobs"
        />
      </section>
      {statsError && (
        <div className="dashboard-inline-error" role="alert">
          <span>{t('dashboard.stats.error_load')}</span>
          <button type="button" onClick={() => loadSection('stats')}>
            {t('dashboard.stats.retry')}
          </button>
        </div>
      )}

      <div className="candidate-dashboard__main-grid">
        <RecentApplications
          applications={applications}
          loading={applicationsLoading}
          error={applicationsError}
          onRetry={() => loadSection('applications')}
        />
        <div className="candidate-dashboard__side">
          <SavedJobsPanel items={savedPreview} loading={statsLoading} onUnsave={toggleSavedJob} />
          <ProfileChecklist profile={profile} />
        </div>
      </div>

      <RecommendedJobs
        jobs={recommendedJobs}
        viewedJobs={viewedJobs}
        savedJobs={savedJobs}
        onToggleSave={toggleSavedJob}
        loading={jobsLoading}
        error={jobsError}
        onRetry={() => loadSection('jobs')}
        jobsLink={jobsLink}
      />
    </div>
  )
}