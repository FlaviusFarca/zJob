import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../lib/AuthProvider'
import { supabase } from '../../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import ApplicationStatusBadge from '../ApplicationStatusBadge'
import '../../pages/employer.css'

function getCandidateInitials(firstName, lastName) {
  const f = (firstName || '').trim().charAt(0).toUpperCase()
  const l = (lastName || '').trim().charAt(0).toUpperCase()
  return (f + l) || '?'
}

export default function EmployerDashboardView({
  companies = [],
  loading: companiesLoading = false,
  error: companiesError = null,
  onRetry,
}) {
  const { user, profile } = useAuth()
  const { t, i18n } = useTranslation()
  const isEn = i18n.resolvedLanguage?.startsWith('en')
  const locale = isEn ? 'en-GB' : 'ro-RO'

  const [jobs, setJobs] = useState([])
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const formatDate = (dateStr) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const fetchStats = useCallback(async (isMountedRef) => {
    if (!profile?.id) return
    setLoading(true)
    setError(false)
    try {
      let companyIds = (companies || []).map((c) => c.id).filter(Boolean)

      if (companyIds.length === 0) {
        const { data: memberRows, error: memErr } = await supabase
          .from('company_members')
          .select('company_id')
          .eq('user_id', profile.id)

        if (memErr) throw memErr
        companyIds = (memberRows || []).map((r) => r.company_id)
      }

      if (companyIds.length === 0) {
        if (isMountedRef.current) {
          setJobs([])
          setApplications([])
          setLoading(false)
        }
        return
      }

      const [jobsRes, appsRes] = await Promise.all([
        supabase
          .from('jobs')
          .select(`
            id, title, city, country, work_mode, is_remote, job_type, status, created_at,
            companies ( id, name ),
            applications ( id, status )
          `)
          .in('company_id', companyIds)
          .order('created_at', { ascending: false }),
        supabase
          .from('applications')
          .select(`
            id, status, created_at,
            jobs!inner ( id, title, company_id, companies ( name ) ),
            profiles ( first_name, last_name )
          `)
          .in('jobs.company_id', companyIds)
          .order('created_at', { ascending: false })
          .limit(6),
      ])

      if (jobsRes.error) throw jobsRes.error
      if (appsRes.error) throw appsRes.error

      if (isMountedRef.current) {
        setJobs(jobsRes.data || [])
        setApplications(appsRes.data || [])
      }
    } catch (err) {
      console.error('Error loading employer stats:', err)
      if (isMountedRef.current) setError(true)
    } finally {
      if (isMountedRef.current) setLoading(false)
    }
  }, [profile?.id, companies])

  useEffect(() => {
    const isMountedRef = { current: true }
    fetchStats(isMountedRef)
    return () => {
      isMountedRef.current = false
    }
  }, [fetchStats])

  const activeJobsCount = jobs.filter((j) => j.status === 'activ').length
  const pausedJobsCount = jobs.filter((j) => j.status === 'suspendat').length
  const totalApplications = jobs.reduce((acc, j) => acc + (j.applications?.length || 0), 0)
  const newApplications = jobs.reduce(
    (acc, j) => acc + (j.applications?.filter((a) => a.status === 'noua').length || 0),
    0
  )

  const pendingCompanies = companies.filter((c) => c.status === 'pending')
  const rejectedCompanies = companies.filter((c) => c.status === 'rejected')
  const verifiedCompaniesCount = companies.filter((c) => c.status === 'verified' || c.status === 'approved').length
  const hasCompanyBanner = pendingCompanies.length > 0 || rejectedCompanies.length > 0

  const displayName =
    profile?.first_name?.trim() ||
    user?.email?.split('@')[0] ||
    ''

  const hasProfileName = Boolean(profile?.first_name?.trim() && profile?.last_name?.trim())
  const isOnboarding = !loading && !companiesLoading && (companies.length === 0 || jobs.length === 0)

  const jobStatusMeta = (status) => {
    if (status === 'activ') {
      return { tone: 'accepted', label: t('employerJobs.status_activ', { defaultValue: 'Active' }) }
    }
    if (status === 'suspendat') {
      return { tone: 'interview', label: t('employerJobs.status_suspendat', { defaultValue: 'Paused' }) }
    }
    return { tone: 'expired', label: t('employerJobs.status_inchis', { defaultValue: 'Closed' }) }
  }

  const renderCompanyBanner = () => {
    if (companiesLoading || !hasCompanyBanner) return null

    if (pendingCompanies.length > 0) {
      const msg = pendingCompanies.length === 1
        ? t('employerDashboard.banner_pending_single', { name: pendingCompanies[0].name })
        : t('employerDashboard.banner_pending', { count: pendingCompanies.length })

      return (
        <div role="status" className="emp-banner emp-banner--pending">
          <span className="emp-banner__text">
            <span className="emp-banner__dot" aria-hidden="true" />
            <span>{msg}</span>
          </span>
          <Link to="/dashboard/companies" className="emp-banner__link">
            {t('employerDashboard.banner_check_status')} →
          </Link>
        </div>
      )
    }

    const msg = rejectedCompanies.length === 1
      ? t('employerDashboard.banner_rejected_single', { name: rejectedCompanies[0].name })
      : t('employerDashboard.banner_rejected', { count: rejectedCompanies.length })

    return (
      <div role="alert" className="emp-banner emp-banner--rejected">
        <span className="emp-banner__text">
          <span className="emp-banner__dot" aria-hidden="true" />
          <span>{msg}</span>
        </span>
        <Link to="/dashboard/companies" className="emp-banner__link">
          {t('employerDashboard.banner_check_status')} →
        </Link>
      </div>
    )
  }

  const handleScrollToApplications = (e) => {
    e.preventDefault()
    document.getElementById('recent-applications')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  if (isOnboarding) {
    const onboardingSteps = [
      {
        key: 'profile',
        title: t('employerDashboard.step_profile'),
        desc: t('employerDashboard.onboarding_step_profile_desc'),
        cta: t('employerDashboard.onboarding_cta_profile'),
        to: '/profile',
        done: hasProfileName,
      },
      {
        key: 'company',
        title: t('employerDashboard.step_company'),
        desc: t('employerDashboard.onboarding_step_company_desc'),
        cta: t('employerDashboard.onboarding_cta_company'),
        to: '/dashboard/company/new',
        done: companies.length > 0,
      },
      {
        key: 'job',
        title: t('employerDashboard.step_first_job'),
        desc: t('employerDashboard.onboarding_step_job_desc'),
        cta: t('employerDashboard.onboarding_cta_job'),
        to: '/new',
        done: jobs.length > 0,
      },
    ]
    const currentStepIndex = onboardingSteps.findIndex((s) => !s.done)

    return (
      <div className="emp-page emp-page--dashboard">
        <div className="emp-onboarding">
          {renderCompanyBanner()}

          {(error || companiesError) && (
            <div role="alert" className="emp-alert emp-alert--error">
              {t('employerDashboard.err_load', { defaultValue: 'Could not load all employer data.' })}
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="emp-btn emp-btn--secondary emp-btn--sm"
                  style={{ marginLeft: '12px' }}
                >
                  {t('common.retry', { defaultValue: 'Retry' })}
                </button>
              )}
            </div>
          )}

          <section className="emp-card emp-onboarding__card">
            <header className="emp-onboarding__header">
              <h1 className="emp-title">
                {t('employerDashboard.onboarding_title', { name: displayName })}
              </h1>
              <p className="emp-subtitle">
                {t('employerDashboard.onboarding_subtitle')}
              </p>
            </header>

            <div className="emp-onboarding__steps">
              {onboardingSteps.map((step, index) => {
                const isCurrent = index === currentStepIndex
                const stateClass = step.done
                  ? 'emp-onboarding__step--done'
                  : isCurrent
                    ? 'emp-onboarding__step--current'
                    : 'emp-onboarding__step--upcoming'

                return (
                  <div key={step.key} className={`emp-onboarding__step ${stateClass}`}>
                    <div className="emp-onboarding__step-left">
                      <span className="emp-onboarding__num" aria-hidden="true">
                        {step.done ? '✓' : index + 1}
                      </span>
                      <div>
                        <p className="emp-onboarding__step-title">{step.title}</p>
                        <p className="emp-onboarding__step-desc">{step.desc}</p>
                      </div>
                    </div>

                    {isCurrent && (
                      <Link to={step.to} className="emp-btn emp-btn--primary emp-btn--sm">
                        {step.cta}
                      </Link>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      </div>
    )
  }

  return (
    <div className="emp-page emp-page--dashboard">
      {/* Minimal Header */}
      <header className="emp-header">
        <div>
          <h1 className="emp-title">{t('employerDashboard.welcome', { name: displayName })}</h1>
          {loading ? (
            <div className="emp-subtitle-skeleton" aria-hidden="true" />
          ) : (
            <p className="emp-subtitle">
              {newApplications > 0
                ? t('employerDashboard.subtitle_new', { count: newApplications })
                : t('employerDashboard.subtitle_caught_up')}
            </p>
          )}
        </div>

        <Link to="/new" className="emp-btn emp-btn--primary">
          + {t('nav.post_job', { defaultValue: 'Post a job' })}
        </Link>
      </header>

      {renderCompanyBanner()}

      {(error || companiesError) && (
        <div role="alert" className="emp-alert emp-alert--error">
          {t('employerDashboard.err_load', { defaultValue: 'Could not load all employer data.' })}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="emp-btn emp-btn--secondary emp-btn--sm"
              style={{ marginLeft: '12px' }}
            >
              {t('common.retry', { defaultValue: 'Retry' })}
            </button>
          )}
        </div>
      )}

      {/* KPI Summary Row */}
      <section className="emp-kpi-grid" aria-label={t('employerDashboard.kpi_aria', { defaultValue: 'Key metrics' })}>
        <Link to="/jobs" className="emp-kpi-card">
          <div className="emp-kpi-card__left">
            <span className="emp-kpi-card__icon emp-kpi-card__icon--green" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="7" width="20" height="14" rx="2" />
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
              </svg>
            </span>
            <div className="emp-kpi-card__body">
              <span className="emp-kpi-card__value">{loading ? '—' : activeJobsCount}</span>
              <span className="emp-kpi-card__meta">
                {t('employerDashboard.kpi_active_jobs', { defaultValue: 'Active jobs' })}
                {!loading && jobs.length !== activeJobsCount && (
                  <>
                    {' · '}
                    {pausedJobsCount > 0
                      ? `${pausedJobsCount} ${t('employerDashboard.paused_label', { defaultValue: 'paused' })}`
                      : `${jobs.length} ${t('employerDashboard.total_label', { defaultValue: 'total' })}`}
                  </>
                )}
              </span>
            </div>
          </div>
          <span className="emp-kpi-card__arrow" aria-hidden="true">→</span>
        </Link>

        {applications.length > 0 ? (
          <a href="#recent-applications" onClick={handleScrollToApplications} className="emp-kpi-card">
            <div className="emp-kpi-card__left">
              <span className="emp-kpi-card__icon emp-kpi-card__icon--blue" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </span>
              <div className="emp-kpi-card__body">
                <span className="emp-kpi-card__value">{loading ? '—' : totalApplications}</span>
                <span className="emp-kpi-card__meta">
                  {t('employerDashboard.kpi_applications', { defaultValue: 'Total applicants' })}
                  {!loading && newApplications > 0 && (
                    <>
                      {' · '}
                      <span className="emp-kpi-card__highlight">
                        {newApplications} {t('employerDashboard.new_label', { defaultValue: 'new' })}
                      </span>
                    </>
                  )}
                </span>
              </div>
            </div>
          </a>
        ) : (
          <div className="emp-kpi-card emp-kpi-card--static">
            <div className="emp-kpi-card__left">
              <span className="emp-kpi-card__icon emp-kpi-card__icon--blue" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </span>
              <div className="emp-kpi-card__body">
                <span className="emp-kpi-card__value">{loading ? '—' : totalApplications}</span>
                <span className="emp-kpi-card__meta">
                  {t('employerDashboard.kpi_applications', { defaultValue: 'Total applicants' })}
                </span>
              </div>
            </div>
          </div>
        )}

        <Link to="/dashboard/companies" className="emp-kpi-card">
          <div className="emp-kpi-card__left">
            <span className={`emp-kpi-card__icon ${pendingCompanies.length > 0 ? 'emp-kpi-card__icon--amber' : ''}`} aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M9 22V12h6v10" />
              </svg>
            </span>
            <div className="emp-kpi-card__body">
              <span className="emp-kpi-card__value">{companiesLoading ? '—' : companies.length}</span>
              <span className="emp-kpi-card__meta">
                {t('employerDashboard.kpi_companies', { defaultValue: 'Companies' })}
                {!companiesLoading && !hasCompanyBanner && companies.length > 1 && (
                  <>
                    {' · '}
                    {verifiedCompaniesCount} {t('employerDashboard.verified_label', { defaultValue: 'verified' })}
                  </>
                )}
              </span>
            </div>
          </div>
          <span className="emp-kpi-card__arrow" aria-hidden="true">→</span>
        </Link>
      </section>

      {/* Section 1: Recent incoming applications */}
      <section id="recent-applications" className="emp-card">
        <div className="emp-card__header">
          <h2 className="emp-card__title">
            {t('employerDashboard.recent_apps_title', { defaultValue: 'Recent incoming applications' })}
          </h2>
        </div>

        {loading ? (
          <div className="emp-empty">{t('common.loading', { defaultValue: 'Loading...' })}</div>
        ) : applications.length === 0 ? (
          <div className="emp-empty emp-empty--compact">
            {t('employerDashboard.no_recent_apps_compact')}
          </div>
        ) : (
          <div className="emp-table-wrap">
            <table className="emp-table">
              <thead>
                <tr>
                  <th>{t('employerDashboard.col_candidate', { defaultValue: 'Candidate' })}</th>
                  <th>{t('employerJobs.col_role', { defaultValue: 'Role' })}</th>
                  <th>{t('employerJobs.col_status', { defaultValue: 'Status' })}</th>
                  <th>{t('employerDashboard.col_date', { defaultValue: 'Date' })}</th>
                  <th style={{ textAlign: 'right' }}>{t('employerJobs.col_actions', { defaultValue: 'Actions' })}</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((app) => {
                  const firstName = app.profiles?.first_name || ''
                  const lastName = app.profiles?.last_name || ''
                  const fullName = `${firstName} ${lastName}`.trim()
                    || t('employerDashboard.anonymous_candidate', { defaultValue: 'Candidate' })
                  const jobId = app.jobs?.id
                  const reviewTo = jobId
                    ? `/dashboard/jobs/${jobId}/applications?applicationId=${app.id}`
                    : '/jobs'
                  return (
                    <tr key={app.id}>
                      <td>
                        <div className="emp-row__main">
                          <span className="emp-cand-avatar" aria-hidden="true">
                            {getCandidateInitials(firstName, lastName)}
                          </span>
                          <span className="emp-row__title">{fullName}</span>
                        </div>
                      </td>
                      <td>{app.jobs?.title || '—'}</td>
                      <td>
                        <ApplicationStatusBadge
                          audience="employer"
                          status={app.status === 'interviu' ? 'interviews' : app.status}
                        />
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(app.created_at)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <Link to={reviewTo} className="emp-card__link">
                          {t('employerDashboard.review_action', { defaultValue: 'Review' })} →
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Section 2: Recent job listings */}
      <section className="emp-card">
        <div className="emp-card__header">
          <h2 className="emp-card__title">
            {t('employerDashboard.recent_jobs_title', { defaultValue: 'Recent job listings' })}
          </h2>
          <Link to="/jobs" className="emp-card__link">
            {t('employerDashboard.view_all_listings', { defaultValue: 'View all listings' })} →
          </Link>
        </div>

        {loading ? (
          <div className="emp-empty">{t('common.loading', { defaultValue: 'Loading...' })}</div>
        ) : (
          <div className="emp-table-wrap">
            <table className="emp-table">
              <thead>
                <tr>
                  <th>{t('employerJobs.col_role', { defaultValue: 'Role' })}</th>
                  <th>{t('employerJobs.col_status', { defaultValue: 'Status' })}</th>
                  <th>{t('employerDashboard.col_applicants', { defaultValue: 'Applicants' })}</th>
                  <th style={{ textAlign: 'right' }}>{t('employerJobs.col_actions', { defaultValue: 'Actions' })}</th>
                </tr>
              </thead>
              <tbody>
                {jobs.slice(0, 5).map((job) => {
                  const meta = jobStatusMeta(job.status)
                  const appCount = job.applications?.length || 0
                  const loc = [job.city, job.country].filter(Boolean).join(', ')
                    || (job.work_mode === 'remote' || job.is_remote
                      ? t('employerJobs.work_mode_remote', { defaultValue: 'Remote' })
                      : '—')
                  return (
                    <tr key={job.id}>
                      <td>
                        <div className="emp-row__title">{job.title}</div>
                        <div className="emp-row__meta">
                          {job.companies?.name || '—'} · {loc}
                        </div>
                      </td>
                      <td>
                        <span className={`ui-status-badge ui-status-badge--${meta.tone}`}>
                          <span className="ui-status-badge__dot" aria-hidden="true" />
                          <span>{meta.label}</span>
                        </span>
                      </td>
                      <td>{appCount}</td>
                      <td style={{ textAlign: 'right' }}>
                        <Link
                          to={`/dashboard/jobs/${job.id}/applications`}
                          className="emp-card__link"
                        >
                          {t('employerDashboard.applicants_action', { defaultValue: 'Applicants' })} →
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
