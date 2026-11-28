import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../lib/AuthProvider'
import FavoriteStar from '../components/FavoriteStar'
import CustomSelect from '../components/CustomSelect'
import ApplyJobModal from '../components/ApplyJobModal'
import { calculateJobSkillMatch } from '../lib/skillMatch'
import { isDigitalProfileComplete } from '../lib/profileValidation'
import { useTranslation } from 'react-i18next'

function getCompanyInitials(name) {
  if (!name) return '?'
  const cleaned = name
    .replace(/\b(s\.?r\.?l\.?|s\.?a\.?|p\.?f\.?a\.?|llc|inc\.?|ltd\.?|gmbh)\b/gi, '')
    .trim()
  const words = (cleaned || name).split(/\s+/)
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

export default function SavedJobsPage() {
  const { profile } = useAuth()
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const locale = i18n.resolvedLanguage?.startsWith('en') ? 'en-GB' : 'ro-RO'

  const [jobs, setJobs] = useState([])
  const [appliedJobs, setAppliedJobs] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [unsavingId, setUnsavingId] = useState(null)
  const [applyModalJob, setApplyModalJob] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortOrder, setSortOrder] = useState('recent')

  useEffect(() => {
    if (!profile?.id) return
    fetchSavedJobs()
  }, [profile?.id])

  async function fetchSavedJobs() {
    setLoading(true)
    setErrorMessage('')

    const [savedRes, appsRes] = await Promise.all([
      supabase
        .from('saved_jobs')
        .select(`
          job_id,
          created_at,
          jobs:job_id (
            id, title, description, requirements, responsibilities, city, country,
            is_remote, work_mode, experience_level, job_type, salary_min, salary_max, status, company_id,
            companies:company_id (id, name, is_domain_verified)
          )
        `)
        .eq('candidate_id', profile.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('applications')
        .select('job_id')
        .eq('candidate_id', profile.id),
    ])

    if (savedRes.error) {
      setErrorMessage(savedRes.error.message || t('savedJobs.load_error', { defaultValue: 'Could not load saved jobs.' }))
      setJobs([])
    } else if (savedRes.data) {
      const formattedJobs = savedRes.data
        .filter((item) => item.jobs !== null)
        .map((item) => ({
          ...item.jobs,
          saved_at: item.created_at,
        }))
      setJobs(formattedJobs)
    }

    if (!appsRes.error && appsRes.data) {
      setAppliedJobs(new Set(appsRes.data.map((a) => a.job_id)))
    }

    setLoading(false)
  }

  const handleUnsave = async (e, jobId) => {
    e.preventDefault()
    e.stopPropagation()
    if (!profile?.id || unsavingId === jobId) return

    setUnsavingId(jobId)
    setErrorMessage('')
    const { error } = await supabase
      .from('saved_jobs')
      .delete()
      .match({ candidate_id: profile.id, job_id: jobId })

    if (!error) {
      setJobs((prev) => prev.filter((j) => j.id !== jobId))
    } else {
      setErrorMessage(error.message || t('jobBoard.save_error'))
    }
    setUnsavingId(null)
  }

  const handleOpenApply = (job) => {
    if (!profile || profile.role !== 'candidat') {
      navigate('/auth')
      return
    }
    if (!isDigitalProfileComplete(profile)) {
      navigate('/profile', {
        state: { notice: t('profile.complete_to_apply', { defaultValue: 'Complete your profile before applying to jobs.' }) },
      })
      return
    }
    setApplyModalJob(job)
  }

  const experienceLabels = {
    'fara experienta': t('jobBoard.no_experience'),
    entry: t('jobBoard.entry'),
    mid: t('jobBoard.mid'),
    senior: t('jobBoard.senior'),
    executiv: t('jobBoard.executive'),
  }

  const counts = useMemo(() => {
    let notApplied = 0
    let applied = 0
    let inactive = 0
    jobs.forEach((job) => {
      if (job.status !== 'activ') inactive += 1
      if (appliedJobs.has(job.id)) applied += 1
      else if (job.status === 'activ') notApplied += 1
    })
    return { all: jobs.length, notApplied, applied, inactive }
  }, [jobs, appliedJobs])

  const filterOptions = useMemo(() => {
    const opts = [
      { id: 'all', label: t('savedJobs.filter_all', { defaultValue: 'All' }), count: counts.all },
      { id: 'not_applied', label: t('savedJobs.filter_not_applied', { defaultValue: 'Not applied' }), count: counts.notApplied },
      { id: 'applied', label: t('savedJobs.filter_applied', { defaultValue: 'Applied' }), count: counts.applied },
    ]
    if (counts.inactive > 0) {
      opts.push({
        id: 'inactive',
        label: t('savedJobs.filter_inactive', { defaultValue: 'Inactive' }),
        count: counts.inactive,
      })
    }
    return opts
  }, [counts, t])

  const visibleJobs = useMemo(() => {
    return jobs
      .filter((job) => {
        if (statusFilter === 'not_applied' && (appliedJobs.has(job.id) || job.status !== 'activ')) return false
        if (statusFilter === 'applied' && !appliedJobs.has(job.id)) return false
        if (statusFilter === 'inactive' && job.status === 'activ') return false

        if (!searchQuery.trim()) return true
        const q = searchQuery.toLowerCase()
        const title = job.title?.toLowerCase() || ''
        const company = job.companies?.name?.toLowerCase() || ''
        return title.includes(q) || company.includes(q)
      })
      .sort((a, b) => {
        if (sortOrder === 'salary_desc') {
          return (b.salary_max || b.salary_min || 0) - (a.salary_max || a.salary_min || 0)
        }
        return new Date(b.saved_at) - new Date(a.saved_at)
      })
  }, [jobs, appliedJobs, statusFilter, searchQuery, sortOrder])

  return (
    <div className="dash-layout saved-jobs-layout">
      <main className="dash-main saved-jobs-page">
        <header className="saved-jobs-page__header">
          <div className="saved-jobs-page__heading">
            <div className="applications-page__title-row">
              <h1>{t('savedJobs.title')}</h1>
              <span className="applications-page__total-pill">{jobs.length}</span>
            </div>
            <p>{t('savedJobs.intro', { defaultValue: 'Keep track of the roles you want to revisit or apply to later.' })}</p>
          </div>
          <div className="saved-jobs-page__header-actions">
            <Link to="/job-board" className="app-btn app-btn--primary">
              {t('candidateApplications.explore_jobs', { defaultValue: 'Explore jobs' })}
            </Link>
          </div>
        </header>

        {errorMessage && (
          <div className="app-alert app-alert--error" role="alert">
            <span>{errorMessage}</span>
            <button
              type="button"
              className="app-alert__close"
              onClick={() => setErrorMessage('')}
              aria-label={t('common.close', { defaultValue: 'Close' })}
            >
              ×
            </button>
          </div>
        )}

        {!loading && jobs.length > 0 && (
          <section className="applications-toolbar" aria-label={t('savedJobs.title')}>
            <div className="applications-filters" role="group" aria-label={t('candidateApplications.filter_by_status', { defaultValue: 'Filter' })}>
              {filterOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={statusFilter === option.id}
                  className={[
                    'applications-filter-pill',
                    statusFilter === option.id ? 'is-active' : '',
                    option.count === 0 && option.id !== 'all' ? 'is-zero' : '',
                  ].filter(Boolean).join(' ')}
                  onClick={() => setStatusFilter(option.id)}
                >
                  <span>{option.label}</span>
                  <span className="applications-filter-pill__count">{option.count}</span>
                </button>
              ))}
            </div>

            <div className="applications-controls">
              <div className="applications-search-wrap">
                <svg
                  className="applications-search-wrap__icon"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('candidateApplications.search_placeholder', { defaultValue: 'Search role or company...' })}
                  className="applications-search-input"
                  aria-label={t('candidateApplications.search_placeholder', { defaultValue: 'Search role or company...' })}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="applications-search-wrap__clear"
                    onClick={() => setSearchQuery('')}
                    aria-label={t('common.clear_search', { defaultValue: 'Clear search' })}
                  >
                    ×
                  </button>
                )}
              </div>

              <CustomSelect
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="custom-select--sort"
                aria-label={t('jobBoard.sort_by', { defaultValue: 'Sort by' })}
                options={[
                  { value: 'recent', label: t('savedJobs.sort_recent', { defaultValue: 'Saved: Most recent' }) },
                  { value: 'salary_desc', label: t('jobBoard.sort_salary_desc', { defaultValue: 'Highest salary' }) },
                ]}
              />
            </div>
          </section>
        )}

        {loading ? (
          <div className="applications-list" aria-busy="true">
            {[1, 2, 3].map((n) => (
              <div key={n} className="app-card-skeleton" aria-hidden="true" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="applications-empty">
            <h2>{t('savedJobs.empty_title')}</h2>
            <p>{t('savedJobs.empty_copy')}</p>
            <Link to="/job-board" className="app-btn app-btn--primary">
              {t('savedJobs.browse_jobs')} <span aria-hidden="true">→</span>
            </Link>
          </div>
        ) : visibleJobs.length === 0 ? (
          <div className="applications-empty">
            <h2>{t('candidateApplications.no_filter_results', { defaultValue: 'No matching jobs' })}</h2>
            <p>{t('candidateApplications.no_filter_copy', { defaultValue: 'Try a different keyword or reset the active filters.' })}</p>
            <button
              type="button"
              className="app-btn app-btn--secondary"
              onClick={() => {
                setStatusFilter('all')
                setSearchQuery('')
              }}
            >
              {t('jobBoard.reset_filters', { defaultValue: 'Reset filters' })}
            </button>
          </div>
        ) : (
          <div className="saved-jobs-list">
            {visibleJobs.map((job) => {
              const isInactive = job.status !== 'activ'
              const alreadyApplied = appliedJobs.has(job.id)
              const companyId = job.company_id || job.companies?.id
              const skillMatch = profile?.role === 'candidat' ? calculateJobSkillMatch(profile.skills, job) : { percent: 0, matched: [] }
              const workMode = job.work_mode === 'hybrid'
                ? t('jobBoard.hybrid')
                : job.work_mode === 'remote' || job.is_remote
                  ? t('jobBoard.remote')
                  : t('jobBoard.on_site')
              const location = [job.city, job.country].filter(Boolean).join(', ')
                || (job.work_mode === 'remote' || job.is_remote ? t('jobBoard.anywhere') : t('jobBoard.location_unspecified'))
              const salaryText =
                job.salary_min && job.salary_max
                  ? `${job.salary_min.toLocaleString(locale)} – ${job.salary_max.toLocaleString(locale)} RON`
                  : job.salary_min
                    ? `${t('jobBoard.from')} ${job.salary_min.toLocaleString(locale)} RON`
                    : job.salary_max
                      ? `${t('jobBoard.up_to')} ${job.salary_max.toLocaleString(locale)} RON`
                      : ''

              return (
                <article key={job.id} className={`saved-job-card ${isInactive ? 'saved-job-card--inactive' : ''}`}>
                  <div className="saved-job-card__main">
                    <div className="saved-job-card__avatar" aria-hidden="true">
                      {getCompanyInitials(job.companies?.name)}
                    </div>

                    <div className="saved-job-card__body">
                      <div className="saved-job-card__title-row">
                        <h2 className="saved-job-card__title">
                          <Link to={`/job-board/${job.id}`} className="saved-job-card__title-link">
                            {job.title}
                          </Link>
                        </h2>
                        {isInactive && (
                          <span className="saved-job-card__inactive-badge">
                            {t('savedJobs.inactive')}
                          </span>
                        )}
                        {skillMatch.percent > 0 && (
                          <span
                            className="saved-job-card__match-badge"
                            title={skillMatch.matched.join(', ')}
                          >
                            {t('jobBoardExtras.skill_match', { percent: skillMatch.percent })}
                          </span>
                        )}
                      </div>

                      <div className="saved-job-card__company">
                        {companyId ? (
                          <Link to={`/companies/${companyId}`} className="app-card__company-link">
                            <span>{job.companies?.name}</span>
                            {job.companies?.is_domain_verified && (
                              <span
                                className="app-card__verified-badge"
                                title={t('companyPublic.verified_domain', { defaultValue: 'Verified domain' })}
                                aria-label={t('companyPublic.verified_domain', { defaultValue: 'Verified domain' })}
                              >
                                ✓
                              </span>
                            )}
                          </Link>
                        ) : (
                          <span>{job.companies?.name}</span>
                        )}
                      </div>

                      <div className="saved-job-card__meta">
                        <span>{workMode}</span>
                        <span aria-hidden="true">·</span>
                        <span>{location}</span>
                        {job.experience_level && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{experienceLabels[job.experience_level] || job.experience_level}</span>
                          </>
                        )}
                        {job.job_type && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{t(`jobTypes.${job.job_type}`, { defaultValue: job.job_type })}</span>
                          </>
                        )}
                        {salaryText && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="saved-job-card__salary-text">{salaryText}</span>
                          </>
                        )}
                        {job.saved_at && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {t('savedJobs.saved_on', {
                                date: new Date(job.saved_at).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }),
                                defaultValue: `Saved ${new Date(job.saved_at).toLocaleDateString(locale)}`,
                              })}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="saved-job-card__actions">
                    <button
                      type="button"
                      onClick={(e) => handleUnsave(e, job.id)}
                      disabled={unsavingId === job.id}
                      className="saved-job-card__star-btn"
                      aria-label={t('jobDetail.remove_saved')}
                      title={t('jobDetail.remove_saved')}
                    >
                      <FavoriteStar filled />
                    </button>

                    <div className="saved-job-card__apply-group">
                      {alreadyApplied ? (
                        <Link
                          to={`/applications?job=${job.id}`}
                          className="saved-job-card__view-app-link"
                        >
                          {t('savedJobs.view_application', { defaultValue: 'View application' })} →
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled={isInactive}
                          onClick={() => handleOpenApply(job)}
                          className="saved-job-card__apply-btn"
                        >
                          {isInactive ? t('savedJobs.inactive') : t('savedJobs.apply_btn', { defaultValue: 'Apply' })}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </main>

      {applyModalJob && (
        <ApplyJobModal
          job={applyModalJob}
          profile={profile}
          onClose={() => setApplyModalJob(null)}
          onSuccess={() => {
            setAppliedJobs((prev) => new Set([...prev, applyModalJob.id]))
          }}
        />
      )}
    </div>
  )
}
