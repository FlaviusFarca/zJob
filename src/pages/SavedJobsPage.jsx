import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../lib/AuthProvider'
import FavoriteStar from '../components/FavoriteStar'
import CustomSelect from '../components/CustomSelect'
import ApplyJobModal from '../components/ApplyJobModal'
import { getCompanyInitials } from '../lib/companyInitials'
import { isDigitalProfileComplete } from '../lib/profileValidation'
import { useTranslation } from 'react-i18next'

const EXPERIENCE_LABELS = {
  'fara experienta': 'jobBoard.no_experience',
  entry: 'jobBoard.entry',
  mid: 'jobBoard.mid',
  senior: 'jobBoard.senior',
  executiv: 'jobBoard.executive',
}

const TOAST_DURATION_MS = 6500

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
  const [restoringId, setRestoringId] = useState(null)
  const [applyModalJob, setApplyModalJob] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortOrder, setSortOrder] = useState('recent')
  const [undoToast, setUndoToast] = useState(null)
  const [liveAnnouncement, setLiveAnnouncement] = useState('')

  const toastTimerRef = useRef(null)
  const toastElRef = useRef(null)
  const toastPausedRef = useRef(false)
  const previousFocusRef = useRef(null)
  const headingRef = useRef(null)

  const clearToastTimer = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current)
      toastTimerRef.current = null
    }
  }, [])

  const dismissToast = useCallback(
    ({ restoreFocus = false } = {}) => {
      clearToastTimer()
      const el = toastElRef.current
      const shouldRestore = restoreFocus && el && el.contains(document.activeElement)
      if (el) {
        try {
          if (typeof el.hidePopover === 'function' && el.matches(':popover-open')) {
            el.hidePopover()
          }
        } catch {
          // Ignore browsers without Popover API or already-closed popovers
        }
      }
      setUndoToast(null)
      if (shouldRestore) {
        const prev = previousFocusRef.current
        window.requestAnimationFrame(() => {
          if (prev && prev.isConnected && typeof prev.focus === 'function') {
            prev.focus()
          } else {
            headingRef.current?.focus()
          }
        })
      }
    },
    [clearToastTimer]
  )

  const scheduleToastDismiss = useCallback(() => {
    clearToastTimer()
    if (toastPausedRef.current) return
    toastTimerRef.current = window.setTimeout(() => {
      dismissToast({ restoreFocus: false })
    }, TOAST_DURATION_MS)
  }, [clearToastTimer, dismissToast])

  const announce = useCallback((text) => {
    if (!text) return
    if (typeof document !== 'undefined' && typeof document.ariaNotify === 'function') {
      try {
        document.ariaNotify(text)
      } catch {
        // Ignore ariaNotify errors and rely on fallback live region below
      }
    }
    setLiveAnnouncement('')
    window.requestAnimationFrame(() => setLiveAnnouncement(text))
  }, [])

  useEffect(() => () => clearToastTimer(), [clearToastTimer])

  useEffect(() => {
    if (!undoToast || applyModalJob) return
    const el = toastElRef.current
    if (!el) return
    try {
      if (typeof el.showPopover === 'function' && !el.matches(':popover-open')) {
        el.showPopover()
      }
    } catch {
      // Fallback CSS keeps toast fixed cleanly on unsupported browsers
    }
    scheduleToastDismiss()
  }, [undoToast, applyModalJob, scheduleToastDismiss])

  const fetchSavedJobs = useCallback(async () => {
    if (!profile?.id) return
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
      setErrorMessage(savedRes.error.message || t('savedJobs.load_error'))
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
  }, [profile?.id, t])

  useEffect(() => {
    fetchSavedJobs()
  }, [fetchSavedJobs])

  const restoreJobInList = useCallback((job, index) => {
    setJobs((prev) => {
      if (prev.some((j) => j.id === job.id)) return prev
      const next = [...prev]
      const clampedIndex = Math.max(0, Math.min(index, next.length))
      next.splice(clampedIndex, 0, job)
      return next
    })
  }, [])

  const handleUnsave = async (e, job) => {
    e.preventDefault()
    e.stopPropagation()
    if (!profile?.id || unsavingId === job.id) return

    previousFocusRef.current = document.activeElement
    const originalIndex = jobs.findIndex((item) => item.id === job.id)

    setUnsavingId(job.id)
    setErrorMessage('')
    toastPausedRef.current = false
    clearToastTimer()
    setJobs((prev) => prev.filter((item) => item.id !== job.id))

    const { error } = await supabase
      .from('saved_jobs')
      .delete()
      .match({ candidate_id: profile.id, job_id: job.id })

    if (error) {
      restoreJobInList(job, originalIndex)
      setErrorMessage(error.message || t('jobBoard.save_error'))
    } else {
      const toastMessage = t('savedJobs.removed_toast', { title: job.title })
      setUndoToast({
        job,
        index: originalIndex,
        message: toastMessage,
      })
      announce(`${toastMessage} ${t('savedJobs.actions_available')}`)
    }
    setUnsavingId(null)
  }

  const handleUndoUnsave = async () => {
    if (!undoToast || !profile?.id || restoringId === undoToast.job.id) return
    const { job, index } = undoToast
    clearToastTimer()
    setRestoringId(job.id)
    setErrorMessage('')
    restoreJobInList(job, index)

    const { error } = await supabase
      .from('saved_jobs')
      .insert({ candidate_id: profile.id, job_id: job.id })

    if (error) {
      setJobs((prev) => prev.filter((item) => item.id !== job.id))
      setErrorMessage(error.message || t('savedJobs.restore_error'))
    } else {
      dismissToast({ restoreFocus: true })
    }
    setRestoringId(null)
  }

  const handleOpenApply = (job) => {
    if (!profile || profile.role !== 'candidat') {
      navigate('/auth')
      return
    }
    if (!isDigitalProfileComplete(profile)) {
      navigate('/profile', {
        state: { notice: t('profile.complete_to_apply') },
      })
      return
    }
    if (undoToast) {
      dismissToast({ restoreFocus: false })
    }
    setApplyModalJob(job)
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
      { id: 'all', label: t('savedJobs.filter_all'), count: counts.all },
      { id: 'not_applied', label: t('savedJobs.filter_not_applied'), count: counts.notApplied },
      { id: 'applied', label: t('savedJobs.filter_applied'), count: counts.applied },
    ]
    if (counts.inactive > 0) {
      opts.push({
        id: 'inactive',
        label: t('savedJobs.filter_inactive'),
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
              <h1 ref={headingRef} tabIndex={-1}>{t('savedJobs.title')}</h1>
              <span className="applications-page__total-pill">{jobs.length}</span>
            </div>
            <p>{t('savedJobs.intro')}</p>
          </div>
          <div className="saved-jobs-page__header-actions">
            <Link to="/job-board" className="app-btn app-btn--secondary">
              {t('candidateApplications.explore_jobs')}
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
              aria-label={t('common.close')}
            >
              ×
            </button>
          </div>
        )}

        {!loading && jobs.length > 0 && (
          <section className="saved-jobs-toolbar" aria-label={t('savedJobs.filters_label')}>
            <div className="saved-jobs-tabs" role="group" aria-label={t('savedJobs.filters_label')}>
              {filterOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={statusFilter === option.id}
                  className={[
                    'saved-jobs-tab',
                    statusFilter === option.id ? 'is-active' : '',
                    option.count === 0 && option.id !== 'all' ? 'is-zero' : '',
                  ].filter(Boolean).join(' ')}
                  onClick={() => setStatusFilter(option.id)}
                >
                  <span>{option.label}</span>
                  <span className="saved-jobs-tab__count">{option.count}</span>
                </button>
              ))}
            </div>

            <div className="saved-jobs-controls">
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
                  placeholder={t('candidateApplications.search_placeholder')}
                  className="applications-search-input"
                  aria-label={t('candidateApplications.search_placeholder')}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="applications-search-wrap__clear"
                    onClick={() => setSearchQuery('')}
                    aria-label={t('common.clear_search')}
                  >
                    ×
                  </button>
                )}
              </div>

              <CustomSelect
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="custom-select--sort saved-jobs-sort"
                aria-label={t('jobBoard.sort_by')}
                options={[
                  { value: 'recent', label: t('savedJobs.sort_recent') },
                  { value: 'salary_desc', label: t('jobBoard.sort_salary_desc') },
                ]}
              />
            </div>
          </section>
        )}

        {loading ? (
          <div className="saved-jobs-list" aria-busy="true">
            {[1, 2, 3].map((n) => (
              <div key={n} className="app-card-skeleton" aria-hidden="true" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="saved-jobs-empty">
            <div className="saved-jobs-empty__icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
              </svg>
            </div>
            <h2>{t('savedJobs.empty_title')}</h2>
            <p>{t('savedJobs.empty_copy')}</p>
            <Link to="/job-board" className="app-btn app-btn--primary">
              {t('savedJobs.browse_jobs')} <span aria-hidden="true">→</span>
            </Link>
          </div>
        ) : visibleJobs.length === 0 ? (
          <div className="saved-jobs-empty">
            <div className="saved-jobs-empty__icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
            </div>
            <h2>{t('candidateApplications.no_filter_results')}</h2>
            <p>{t('candidateApplications.no_filter_copy')}</p>
            <button
              type="button"
              className="app-btn app-btn--secondary"
              onClick={() => {
                setStatusFilter('all')
                setSearchQuery('')
              }}
            >
              {t('jobBoard.reset_filters')}
            </button>
          </div>
        ) : (
          <div className="saved-jobs-list">
            {visibleJobs.map((job) => {
              const isInactive = job.status !== 'activ'
              const alreadyApplied = appliedJobs.has(job.id)
              const companyId = job.company_id || job.companies?.id
              const isRemote = job.work_mode === 'remote' || (job.work_mode !== 'hybrid' && job.work_mode !== 'on-site' && job.is_remote)
              const workMode = job.work_mode === 'hybrid'
                ? t('jobBoard.hybrid')
                : isRemote
                  ? t('jobBoard.remote')
                  : t('jobBoard.on_site')
              const location = [job.city, job.country].filter(Boolean).join(', ')
                || (isRemote ? t('jobBoard.anywhere') : t('jobBoard.location_unspecified'))
              const salaryText =
                job.salary_min && job.salary_max
                  ? `${job.salary_min.toLocaleString(locale)} – ${job.salary_max.toLocaleString(locale)} RON`
                  : job.salary_min
                    ? `${t('jobBoard.from')} ${job.salary_min.toLocaleString(locale)} RON`
                    : job.salary_max
                      ? `${t('jobBoard.up_to')} ${job.salary_max.toLocaleString(locale)} RON`
                      : ''
              const savedDateText = job.saved_at
                ? t('savedJobs.saved_on', {
                    date: new Date(job.saved_at).toLocaleDateString(locale, {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    }),
                  })
                : ''
              const experienceKey = EXPERIENCE_LABELS[job.experience_level]
              const experienceLabel = experienceKey ? t(experienceKey) : job.experience_level

              return (
                <article
                  key={job.id}
                  className={`saved-job-card ${isInactive ? 'saved-job-card--inactive' : ''}`}
                >
                  <div className="saved-job-card__main">
                    <div className="saved-job-card__avatar" aria-hidden="true">
                      {job.companies?.logo_url ? (
                        <img
                          src={job.companies.logo_url}
                          alt=""
                          className="saved-job-card__avatar-img"
                          loading="lazy"
                        />
                      ) : (
                        getCompanyInitials(job.companies?.name)
                      )}
                    </div>

                    <div className="saved-job-card__body">
                      <div className="saved-job-card__title-row">
                        <h2 className="saved-job-card__title">
                          <Link to={`/job-board/${job.id}`} className="saved-job-card__title-link">
                            {job.title}
                          </Link>
                        </h2>

                        {alreadyApplied && (
                          <span className="saved-job-card__status-badge saved-job-card__status-badge--applied">
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M20 6 9 17l-5-5" />
                            </svg>
                            <span>{t('savedJobs.applied_badge')}</span>
                          </span>
                        )}

                        {isInactive && (
                          <span className="saved-job-card__status-badge saved-job-card__status-badge--inactive">
                            {t('savedJobs.inactive')}
                          </span>
                        )}
                      </div>

                      <div className="saved-job-card__company">
                        {companyId ? (
                          <Link to={`/companies/${companyId}`} className="saved-job-card__company-link">
                            <span>{job.companies?.name}</span>
                            {job.companies?.is_domain_verified && (
                              <span
                                className="app-card__verified-badge"
                                title={t('companyPublic.verified_domain')}
                                aria-label={t('companyPublic.verified_domain')}
                              >
                                ✓
                              </span>
                            )}
                          </Link>
                        ) : (
                          <span>{job.companies?.name}</span>
                        )}
                      </div>

                      <div className="saved-job-card__attributes">
                        <span className="saved-job-chip saved-job-chip--mode">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="2" y="3" width="20" height="14" rx="2" />
                            <path d="M8 21h8" />
                            <path d="M12 17v4" />
                          </svg>
                          <span>{workMode}</span>
                        </span>

                        <span className="saved-job-chip">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                            <circle cx="12" cy="10" r="3" />
                          </svg>
                          <span>{location}</span>
                        </span>

                        {experienceLabel && (
                          <span className="saved-job-chip">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <rect x="2" y="7" width="20" height="14" rx="2" />
                              <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
                            </svg>
                            <span>{experienceLabel}</span>
                          </span>
                        )}

                        {job.job_type && (
                          <span className="saved-job-chip">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <circle cx="12" cy="12" r="10" />
                              <polyline points="12 6 12 12 16 14" />
                            </svg>
                            <span>{t(`jobTypes.${job.job_type}`, { defaultValue: job.job_type })}</span>
                          </span>
                        )}
                      </div>

                      {savedDateText && (
                        <p className="saved-job-card__saved-at">{savedDateText}</p>
                      )}
                    </div>
                  </div>

                  <div className="saved-job-card__aside">
                    {salaryText && (
                      <div className="saved-job-card__salary">{salaryText}</div>
                    )}

                    <div className="saved-job-card__action-row">
                      {alreadyApplied ? (
                        <Link
                          to={`/applications?job=${job.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="saved-job-card__view-app-link"
                        >
                          <span>{t('savedJobs.view_application')}</span>
                          <span aria-hidden="true">→</span>
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled={isInactive}
                          onClick={(e) => {
                            e.stopPropagation()
                            handleOpenApply(job)
                          }}
                          className="saved-job-card__apply-btn"
                        >
                          {isInactive ? t('savedJobs.inactive') : t('savedJobs.apply_btn')}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => handleUnsave(e, job)}
                        disabled={unsavingId === job.id}
                        className="saved-job-card__star-btn"
                        aria-label={t('savedJobs.remove_saved_tooltip')}
                        title={t('savedJobs.remove_saved_tooltip')}
                        data-tooltip={t('savedJobs.remove_saved_tooltip')}
                      >
                        <FavoriteStar filled size={18} />
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </main>

      <div
        className="saved-jobs-toast-region"
        role="region"
        aria-label={t('savedJobs.notifications_region')}
      >
        {undoToast && !applyModalJob && (
          <div
            ref={toastElRef}
            popover="manual"
            className="saved-jobs-toast"
            onMouseEnter={() => {
              toastPausedRef.current = true
              clearToastTimer()
            }}
            onMouseLeave={() => {
              toastPausedRef.current = false
              scheduleToastDismiss()
            }}
            onFocus={() => {
              toastPausedRef.current = true
              clearToastTimer()
            }}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) {
                toastPausedRef.current = false
                scheduleToastDismiss()
              }
            }}
          >
            <span className="saved-jobs-toast__message">{undoToast.message}</span>
            <div className="saved-jobs-toast__actions">
              <button
                type="button"
                className="saved-jobs-toast__undo"
                disabled={restoringId === undoToast.job.id}
                onClick={handleUndoUnsave}
              >
                {t('savedJobs.undo')}
              </button>
              <button
                type="button"
                className="saved-jobs-toast__close"
                aria-label={t('common.close')}
                onClick={() => dismissToast({ restoreFocus: true })}
              >
                ×
              </button>
            </div>
          </div>
        )}

        {liveAnnouncement && (
          <p className="sr-only">{t('savedJobs.notifications_region')}</p>
        )}
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>
      </div>

      {applyModalJob && (
        <ApplyJobModal
          job={applyModalJob}
          profile={profile}
          onClose={() => setApplyModalJob(null)}
          onSuccess={() => {
            const jobId = applyModalJob.id
            setAppliedJobs((prev) => new Set([...prev, jobId]))
          }}
        />
      )}
    </div>
  )
}
