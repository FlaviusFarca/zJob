import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../lib/AuthProvider'
import { supabase } from '../../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import DashboardIcon from './DashboardIcon'
import StatCard from './StatCard'
import RecentApplications from './RecentApplications'
import ProfileChecklist from './ProfileChecklist'
import RecommendedJobs from './RecommendedJobs'

const EMPTY_STATS = { applications: 0, viewed: 0, saved: 0 }

function capitalizeName(name) {
  if (!name) return 'Candidat'
  return name.charAt(0).toLocaleUpperCase('ro-RO') + name.slice(1)
}

function readViewedJobs(profileId) {
  try {
    return new Set(JSON.parse(localStorage.getItem(`jobusor:viewed-jobs:${profileId}`) || '[]'))
  } catch {
    return new Set()
  }
}

export default function CandidateDashboardView() {
  const { profile } = useAuth()
  const { t } = useTranslation()
  const [stats, setStats] = useState(EMPTY_STATS)
  const [applications, setApplications] = useState([])
  const [recommendedJobs, setRecommendedJobs] = useState([])
  const [savedJobs, setSavedJobs] = useState(new Set())
  const [viewedJobs, setViewedJobs] = useState(() => readViewedJobs(profile?.id))
  const [loading, setLoading] = useState(true)
  const [statsError, setStatsError] = useState(false)
  const [applicationsError, setApplicationsError] = useState(false)
  const [jobsError, setJobsError] = useState(false)

  const fetchDashboardData = useCallback(async () => {
    if (!profile?.id) return
    setLoading(true)
    setStatsError(false)
    setApplicationsError(false)
    setJobsError(false)
    try {
      const applicationsQuery = supabase
        .from('applications')
        .select('id, status, created_at, jobs(id, title, companies(name))')
        .eq('candidate_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(5)

      let jobsQuery = supabase
        .from('jobs')
        .select('id, title, companies(name), city, country, is_remote, work_mode, experience_level, job_type, salary_min, salary_max')
        .eq('status', 'activ')
        .order('created_at', { ascending: false })
        .limit(6)
      if (profile.experience_level) jobsQuery = jobsQuery.eq('experience_level', profile.experience_level)

      const [totalResult, viewedResult, savedCountResult, applicationListResult, savedListResult, jobsResult] = await Promise.all([
        supabase.from('applications').select('id', { count: 'exact', head: true }).eq('candidate_id', profile.id),
        supabase.from('applications').select('id', { count: 'exact', head: true }).eq('candidate_id', profile.id).in('status', ['vizualizata', 'acceptata']),
        supabase.from('saved_jobs').select('id', { count: 'exact', head: true }).eq('candidate_id', profile.id),
        applicationsQuery,
        supabase.from('saved_jobs').select('job_id').eq('candidate_id', profile.id),
        jobsQuery,
      ])

      setStats({
        applications: totalResult.count || 0,
        viewed: viewedResult.count || 0,
        saved: savedCountResult.count || 0,
      })
      setStatsError(Boolean(totalResult.error || viewedResult.error || savedCountResult.error || savedListResult.error))
      if (applicationListResult.error) setApplicationsError(true)
      else setApplications(applicationListResult.data || [])
      if (jobsResult.error) setJobsError(true)
      else setRecommendedJobs(jobsResult.data || [])
      setSavedJobs(new Set((savedListResult.data || []).map(item => item.job_id)))
      setViewedJobs(readViewedJobs(profile.id))
    } catch (error) {
      console.error('Nu s-au putut încărca datele dashboardului:', error)
      setStatsError(true)
      setApplicationsError(true)
      setJobsError(true)
    } finally {
      setLoading(false)
    }
  }, [profile])

  useEffect(() => {
    fetchDashboardData()
  }, [fetchDashboardData])

  const toggleSavedJob = async (event, jobId) => {
    event.preventDefault()
    event.stopPropagation()
    const wasSaved = savedJobs.has(jobId)
    setSavedJobs(current => {
      const next = new Set(current)
      if (wasSaved) next.delete(jobId)
      else next.add(jobId)
      return next
    })
    setStats(current => ({ ...current, saved: Math.max(0, current.saved + (wasSaved ? -1 : 1)) }))

    const result = wasSaved
      ? await supabase.from('saved_jobs').delete().match({ candidate_id: profile.id, job_id: jobId })
      : await supabase.from('saved_jobs').insert({ candidate_id: profile.id, job_id: jobId })
    if (result.error) {
      setSavedJobs(current => {
        const next = new Set(current)
        if (wasSaved) next.add(jobId)
        else next.delete(jobId)
        return next
      })
      setStats(current => ({ ...current, saved: Math.max(0, current.saved + (wasSaved ? 1 : -1)) }))
    }
  }

  return (
    <div className="candidate-dashboard">
      <header className="candidate-dashboard__welcome">
        <div>
          <p className="candidate-dashboard__eyebrow">{t('dashboard.candidate.eyebrow')}</p>
          <h1>{t('dashboard.candidate.welcome', { name: capitalizeName(profile?.first_name) })}</h1>
          <p className="candidate-dashboard__subtitle">{t('dashboard.candidate.subtitle')}</p>
        </div>
        <Link to="/jobs" className="candidate-dashboard__search-button">
          <DashboardIcon name="search" size={17} />
          {t('dashboard.candidate.search_jobs')}
        </Link>
      </header>

      <section className="candidate-dashboard__stats" aria-label={t('dashboard.stats.aria_label', 'Statistici')}>
        <StatCard label={t('dashboard.stats.applications_submitted')} value={stats.applications} icon="applications" tone="blue" loading={loading} actionLabel={t('dashboard.view_all')} actionTo="/applications" />
        <StatCard label={t('dashboard.stats.applications_viewed')} value={stats.viewed} icon="eye" tone="violet" loading={loading} actionLabel={t('dashboard.view_all')} actionTo="/applications" />
        <StatCard label={t('dashboard.stats.jobs_saved')} value={stats.saved} icon="saved" tone="green" loading={loading} actionLabel={t('dashboard.view_all')} actionTo="/saved-jobs" />
      </section>
      {statsError && (
        <div className="dashboard-inline-error" role="alert">
          <span>{t('dashboard.stats.error_load')}</span>
          <button type="button" onClick={fetchDashboardData}>{t('dashboard.stats.retry')}</button>
        </div>
      )}

      <div className="candidate-dashboard__main-grid">
        <RecentApplications
          applications={applications}
          loading={loading}
          error={applicationsError}
          onRetry={fetchDashboardData}
        />
        <ProfileChecklist profile={profile} />
      </div>

      <RecommendedJobs
        jobs={recommendedJobs}
        viewedJobs={viewedJobs}
        savedJobs={savedJobs}
        onToggleSave={toggleSavedJob}
        loading={loading}
        error={jobsError}
        onRetry={fetchDashboardData}
      />
    </div>
  )
}
