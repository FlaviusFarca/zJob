import { useState, useEffect, useMemo } from 'react'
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

function getJobApplicantCount(job) {
  if (!Array.isArray(job?.applications) || job.applications.length === 0) return 0
  if (typeof job.applications[0]?.count === 'number') return job.applications[0].count
  return job.applications.length
}

const EMPTY_STATS = {
  totalJobs: 0,
  activeJobs: 0,
  pausedJobs: 0,
  totalApplications: 0,
  newApplications: 0,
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
  const [stats, setStats] = useState(EMPTY_STATS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [reloadTick, setReloadTick] = useState(0)

  const companyIdsKey = useMemo(
    () => (companies || []).map((c) => c.id).filter(Boolean).sort().join(','),
    [companies]
  )

  const formatDate = (dateStr) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const handleRetry = () => {
    if (companiesError && onRetry) onRetry()
    if (error) setReloadTick((n) => n + 1)
  }

  useEffect(() => {
    if (companiesLoading) return

    if (!profile?.id) {
      setLoading(false)
      return
    }

    let cancelled = false

    async function loadDashboard() {
      setLoading(true)
      setError(false)

      try {
        let companyIds = companyIdsKey ? companyIdsKey.split(',') : []

        if (companyIds.length === 0) {
          const { data: memberRows, error: memErr } = await supabase
            .from('company_members')
            .select('company_id')
            .eq('user_id', profile.id)

          if (memErr) throw memErr
          companyIds = (memberRows || []).map((r) => r.company_id).filter(Boolean)
        }

        if (companyIds.length === 0) {
          if (!cancelled) {
            setJobs([])
            setApplications([])
            setStats(EMPTY_STATS)
          }
          return
        }

        const results = await Promise.all([
          supabase
            .from('jobs')
            .select(`
              id, title, city, country, work_mode, is_remote, status,
              companies ( id, name ),
              applications ( count )
            `)
            .in('company_id', companyIds)
            .order('created_at', { ascending: false })
            .limit(5),
          supabase
            .from('applications')
            .select(`
              id, status, created_at,
              jobs!inner ( id, title, company_id ),
              profiles ( first_name, last_name )
            `)
            .in('jobs.company_id', companyIds)
            .order('created_at', { ascending: false })
            .limit(6),
          supabase
            .from('jobs')
            .select('id', { count: 'exact', head: true })
            .in('company_id', companyIds),
          supabase
            .from('jobs')
            .select('id', { count: 'exact', head: true })
            .in('company_id', companyIds)
            .eq('status', 'activ'),
          supabase
            .from('jobs')
            .select('id', { count: 'exact', head: true })
            .in('company_id', companyIds)
            .eq('status', 'suspendat'),
          supabase
            .from('applications')
            .select('id, jobs!inner(company_id)', { count: 'exact', head: true })
            .in('jobs.company_id', companyIds),
          supabase
            .from('applications')
            .select('id, jobs!inner(company_id)', { count: 'exact', head: true })
            .in('jobs.company_id', companyIds)
            .eq('status', 'noua'),
        ])

        const firstError = results.find((res) => res.error)?.error
        if (firstError) throw firstError

        const [
          recentJobsRes,
          recentAppsRes,
          totalJobsRes,
          activeJobsRes,
          pausedJobsRes,
          totalAppsRes,
          newAppsRes,
        ] = results

        if (!cancelled) {
          setJobs(recentJobsRes.data || [])
          setApplications(recentAppsRes.data || [])
          setStats({
            totalJobs: totalJobsRes.count ?? 0,
            activeJobs: activeJobsRes.count ?? 0,
            pausedJobs: pausedJobsRes.count ?? 0,
            totalApplications: totalAppsRes.count ?? 0,
            newApplications: newAppsRes.count ?? 0,
          })
        }
      } catch (err) {
        console.error('Error loading employer stats:', err)
        if (!cancelled) setError(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadDashboard()

    return () => {
      cancelled = true
    }
  }, [profile?.id, companiesLoading, companyIdsKey, reloadTick])

  const pendingCompanies = companies.filter((c) => c.status === 'pending')
  const rejectedCompanies = companies.filter((c) => c.status === 'rejected')
  const verifiedCompaniesCount = companies.filter(
    (c) => c.status === 'verified' || c.status === 'approved'
  ).length
  const hasCompanyBanner = pendingCompanies.length > 0 || rejectedCompanies.length > 0

  const displayName =
    profile?.first_name?.trim() ||
    user?.email?.split('@')[0] ||
    ''

  const hasProfileName = Boolean(profile?.first_name?.trim() && profile?.last_name?.trim())
  const isOnboarding =
    !loading &&
    !companiesLoading &&
    !error &&
    !companiesError &&
    (companies.length === 0 || stats.totalJobs === 0)

  const canRetry = Boolean(error || (companiesError && onRetry))

  const jobStatusMeta = (status) => {
    if (status === 'activ') {
      return { tone: 'active', label: t('employerJobs.status_activ', { defaultValue: 'Active' }) }
    }
    if (status === 'suspendat') {
      return { tone: 'paused', label: t('employerJobs.status_suspendat', { defaultValue: 'Paused' }) }
    }
    return { tone: 'closed', label: t('employerJobs.status_inchis', { defaultValue: 'Closed' }) }
  }

  const renderCompanyBanners = () => {
    if (companiesLoading || !hasCompanyBanner) return null

    const rejectedMsg = rejectedCompanies.length === 1
      ? t('employerDashboard.banner_rejected_single', { name: rejectedCompanies[0].name })
      : t('employerDashboard.banner_rejected', { count: rejectedCompanies.length })

    const pendingMsg = pendingCompanies.length === 1
      ? t('employerDashboard.banner_pending_single', { name: pendingCompanies[0].name })
      : t('employerDashboard.banner_pending', { count: pendingCompanies.length })

    return (
      <div className="emp-banners">
        {rejectedCompanies.length > 0 && (
          <div role="alert" className="emp-banner emp-banner--rejected">
            <span className="emp-banner__text">
              <span className="emp-banner__dot" aria-hidden="true" />
              <span>{rejectedMsg}</span>
            </span>
            <Link to="/dashboard/companies" className="emp-banner__link">
              {t('employerDashboard.banner_check_status')} →
            </Link>
          </div>
        )}

        {pendingCompanies.length > 0 && (
          <div role="status" className="emp-banner emp-banner--pending">
            <span className="emp-banner__text">
              <span className="emp-banner__dot" aria-hidden="true" />
              <span>{pendingMsg}</span>
            </span>
            <Link to="/dashboard/companies" className="emp-banner__link">
              {t('employerDashboard.banner_check_status')} →
            </Link>
          </div>
        )}
      </div>
    )
  }

  const renderErrorAlert = () => {
    if (!error && !companiesError) return null

    return (
      <div role="alert" className="emp-alert emp-alert--error">
        <span>
          {t('employerDashboard.err_load', { defaultValue: 'Could not load all employer data.' })}
        </span>
        {canRetry && (
          <button
            type="button"
            onClick={handleRetry}
            className="emp-btn emp-btn--secondary emp-btn--sm emp-alert__retry"
          >
            {t('common.retry', { defaultValue: 'Retry' })}
          </button>
        )}
      </div>
    )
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
        done: stats.totalJobs > 0,
      },
    ]
    const currentStepIndex = onboardingSteps.findIndex((s) => !s.done)
    const completedCount = onboardingSteps.filter((s) => s.done).length
    const progressPct = Math.round((completedCount / onboardingSteps.length) * 100)

    return (
      <div className="emp-page emp-page--dashboard">
        <div className="emp-onboarding">
          {renderCompanyBanners()}
          {renderErrorAlert()}

          <section className="emp-card emp-onboarding__card">
            <header className="emp-onboarding__header">
              <div className="emp-onboarding__header-top">
                <h1 className="emp-title">
                  {t('employerDashboard.onboarding_title', { name: displayName })}
                </h1>
                <span className="emp-onboarding__progress-label">
                  {completedCount}/{onboardingSteps.length}
                </span>
              </div>
              <p className="emp-subtitle">
                {t('employerDashboard.onboarding_subtitle')}
              </p>
              <div className="emp-onboarding__progress" aria-hidden="true">
                <div
                  className="emp-onboarding__progress-bar"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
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
                        {step.done ? (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        ) : (
                          index + 1
                        )}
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
      {/* Header */}
      <header className="emp-header">
        <div>
          <h1 className="emp-title">{t('employerDashboard.welcome', { name: displayName })}</h1>
          {loading ? (
            <div className="emp-subtitle-skeleton" aria-hidden="true" />
          ) : (
            <p className="emp-subtitle">
              {stats.newApplications > 0
                ? t('employerDashboard.subtitle_new', { count: stats.newApplications })
                : t('employerDashboard.subtitle_caught_up')}
            </p>
          )}
        </div>

        <Link to="/new" className="emp-btn emp-btn--primary">
          + {t('nav.post_job', { defaultValue: 'Post a job' })}
        </Link>
      </header>

      {renderCompanyBanners()}
      {renderErrorAlert()}

      {/* KPI Summary Row — actionable metric cards */}
      <section
        className="emp-kpi-grid"
        aria-label={t('employerDashboard.kpi_aria', { defaultValue: 'Key metrics' })}
      >
        <Link to="/jobs" className="emp-kpi-card">
          <div className="emp-kpi-card__left">
            <span className="emp-kpi-card__icon emp-kpi-card__icon--green" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="7" width="20" height="14" rx="2" />
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
              </svg>
            </span>
            <div className="emp-kpi-card__body">
              <span className="emp-kpi-card__value">{loading ? '—' : stats.activeJobs}</span>
              <span className="emp-kpi-card__meta">
                {t('employerDashboard.kpi_active_jobs', { defaultValue: 'Active jobs' })}
                {!loading && stats.totalJobs !== stats.activeJobs && (
                  <>
                    {' · '}
                    {stats.pausedJobs > 0
                      ? `${stats.pausedJobs} ${t('employerDashboard.paused_label', { defaultValue: 'paused' })}`
                      : `${stats.totalJobs} ${t('employerDashboard.total_label', { defaultValue: 'total' })}`}
                  </>
                )}
              </span>
            </div>
          </div>
          <span className="emp-kpi-card__arrow" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </span>
        </Link>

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
              <span className="emp-kpi-card__value">{loading ? '—' : stats.totalApplications}</span>
              <span className="emp-kpi-card__meta">
                {t('employerDashboard.kpi_applications', { defaultValue: 'Total applicants' })}
              </span>
            </div>
          </div>
        </div>

        <Link to="/dashboard/companies" className="emp-kpi-card">
          <div className="emp-kpi-card__left">
            <span
              className={`emp-kpi-card__icon${pendingCompanies.length > 0 ? ' emp-kpi-card__icon--amber' : ''}`}
              aria-hidden="true"
            >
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
          <span className="emp-kpi-card__arrow" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </span>
        </Link>
      </section>

      {/* Main Content Grid: Applications (Primary) + Recent Jobs (Compact Sidebar) */}
      <div className="emp-dashboard-grid">
        {/* Section 1: Recent incoming applications */}
        <section id="recent-applications" className="emp-card emp-dashboard-grid__main">
          <div className="emp-card__header">
            <div className="emp-card__title-group">
              <h2 className="emp-card__title">
                {t('employerDashboard.recent_apps_title', { defaultValue: 'Recent incoming applications' })}
              </h2>
              {!loading && stats.newApplications > 0 && (
                <span className="emp-card__badge">
                  {stats.newApplications} {t('employerDashboard.new_label', { defaultValue: 'new' })}
                </span>
              )}
            </div>
            <Link to="/jobs" className="emp-card__link emp-card__link--subtle">
              {t('employerDashboard.view_all_listings', { defaultValue: 'View all' })}
            </Link>
          </div>

          {loading ? (
            <div className="emp-skeleton-list" aria-busy="true" aria-label={t('common.loading', { defaultValue: 'Loading...' })}>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="emp-skeleton-row">
                  <span className="emp-skeleton-avatar" />
                  <span className="emp-skeleton-line emp-skeleton-line--md" />
                  <span className="emp-skeleton-line emp-skeleton-line--sm" />
                </div>
              ))}
            </div>
          ) : applications.length === 0 ? (
            <div className="emp-empty emp-empty--compact">
              <p>
                {t('employerDashboard.no_recent_apps_compact', {
                  defaultValue: 'No incoming applications yet.',
                })}
              </p>
              <Link to="/jobs" className="emp-card__link">
                {t('employerDashboard.view_all_listings', { defaultValue: 'View all' })} →
              </Link>
            </div>
          ) : (
            <div className="emp-app-list">
              <div className="emp-app-header" aria-hidden="true">
                <span>{t('employerDashboard.col_candidate', { defaultValue: 'Candidate' })}</span>
                <span>{t('employerJobs.col_role', { defaultValue: 'Role' })}</span>
                <span>{t('employerJobs.col_status', { defaultValue: 'Status' })}</span>
                <span className="emp-app-header__date">
                  {t('employerDashboard.col_date', { defaultValue: 'Date' })}
                </span>
                <span />
              </div>

              {applications.map((app) => {
                const firstName = app.profiles?.first_name || ''
                const lastName = app.profiles?.last_name || ''
                const fullName = `${firstName} ${lastName}`.trim()
                  || t('employerDashboard.anonymous_candidate', { defaultValue: 'Candidate' })
                const jobId = app.jobs?.id
                const reviewTo = jobId
                  ? `/dashboard/jobs/${jobId}/applications?applicationId=${app.id}`
                  : '/jobs'

                const isNew = app.status === 'noua'

                return (
                  <Link
                    key={app.id}
                    to={reviewTo}
                    className={`emp-app-row${isNew ? ' emp-app-row--new' : ''}`}
                    aria-label={`${fullName} — ${app.jobs?.title || ''} — ${formatDate(app.created_at)}`}
                  >
                    <div className="emp-app-row__candidate">
                      <span className="emp-cand-avatar" aria-hidden="true">
                        {getCandidateInitials(firstName, lastName)}
                      </span>
                      <span className="emp-row__title">{fullName}</span>
                    </div>

                    <div className="emp-app-row__role" title={app.jobs?.title || ''}>
                      {app.jobs?.title || '—'}
                    </div>

                    <div className="emp-app-row__status">
                      <ApplicationStatusBadge audience="employer" status={app.status} />
                    </div>

                    <div className="emp-app-row__date">{formatDate(app.created_at)}</div>

                    <span className="emp-chevron" aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </span>
                  </Link>
                )
              })}
            </div>
          )}
        </section>

        {/* Section 2: Recent job listings (Compact Sidebar List) */}
        <section className="emp-card emp-dashboard-grid__side">
          <div className="emp-card__header">
            <h2 className="emp-card__title">
              {t('employerDashboard.recent_jobs_title', { defaultValue: 'Recent job listings' })}
            </h2>
            <Link to="/jobs" className="emp-card__link emp-card__link--subtle">
              {t('employerDashboard.view_all_listings', { defaultValue: 'View all' })}
            </Link>
          </div>

          {loading ? (
            <div className="emp-skeleton-list" aria-busy="true" aria-label={t('common.loading', { defaultValue: 'Loading...' })}>
              {[0, 1, 2].map((i) => (
                <div key={i} className="emp-skeleton-row">
                  <span className="emp-skeleton-line emp-skeleton-line--lg" />
                  <span className="emp-skeleton-line emp-skeleton-line--xs" />
                </div>
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <div className="emp-empty emp-empty--compact">
              <p>{t('employerDashboard.no_recent_jobs', { defaultValue: 'No job listings yet.' })}</p>
              <Link to="/new" className="emp-btn emp-btn--primary emp-btn--sm">
                + {t('nav.post_job', { defaultValue: 'Post a job' })}
              </Link>
            </div>
          ) : (
            <div className="emp-job-list">
              {jobs.map((job) => {
                const meta = jobStatusMeta(job.status)
                const appCount = getJobApplicantCount(job)
                const loc = [job.city, job.country].filter(Boolean).join(', ')
                  || (job.work_mode === 'remote' || job.is_remote
                    ? t('employerJobs.work_mode_remote', { defaultValue: 'Remote' })
                    : '—')

                return (
                  <Link
                    key={job.id}
                    to={`/dashboard/jobs/${job.id}/applications`}
                    className="emp-job-item"
                  >
                    <div className="emp-job-item__main">
                      <div className="emp-job-item__title" title={job.title}>
                        {job.title}
                      </div>
                      <div className="emp-job-item__sub">
                        <span className={`emp-job-status emp-job-status--${meta.tone}`}>
                          <span className="emp-job-status__dot" aria-hidden="true" />
                          <span>{meta.label}</span>
                        </span>
                        <span className="emp-job-item__sep" aria-hidden="true">·</span>
                        <span className="emp-job-item__meta-inline">
                          {job.companies?.name || '—'} · {loc}
                        </span>
                      </div>
                    </div>

                    <div className="emp-job-item__right">
                      <span className={`emp-job-item__pill${appCount > 0 ? ' emp-job-item__pill--active' : ''}`}>
                        {t('employerJobs.applicants_count', { count: appCount })}
                      </span>
                      <span className="emp-chevron" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="9 18 15 12 9 6" />
                        </svg>
                      </span>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}