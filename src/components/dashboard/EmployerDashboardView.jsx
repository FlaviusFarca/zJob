import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../lib/AuthProvider'
import { supabase } from '../../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import CompanyAvatar from '../CompanyAvatar'
import CompanyStatusBadge from '../CompanyStatusBadge'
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
  const verifiedCompaniesCount = companies.filter((c) => c.status === 'verified' || c.status === 'approved').length
  const pendingCompaniesCount = companies.filter((c) => c.status === 'pending').length

  const pipelineCounts = jobs.reduce(
    (acc, j) => {
      for (const a of j.applications || []) {
        if (a.status === 'noua') acc.new += 1
        else if (a.status === 'vizualizata') acc.viewed += 1
        else if (a.status === 'interviu' || a.status === 'interviews') acc.interview += 1
        else if (a.status === 'acceptata') acc.accepted += 1
      }
      return acc
    },
    { new: 0, viewed: 0, interview: 0, accepted: 0 }
  )
  const firstJobWithNew = jobs.find((j) => (j.applications || []).some((a) => a.status === 'noua'))
  const reviewedCount = totalApplications - newApplications
  const reviewedPercent = totalApplications > 0 ? Math.round((reviewedCount / totalApplications) * 100) : 0

  const getDynamicSubtitle = () => {
    if (jobs.length === 0) return t('employerDashboard.subtitle_empty')
    if (newApplications > 0 && pendingCompaniesCount > 0) {
      return t('employerDashboard.subtitle_new_and_pending', { count: newApplications, pending: pendingCompaniesCount })
    }
    if (newApplications > 0) {
      return t('employerDashboard.subtitle_new_only', { count: newApplications })
    }
    if (pendingCompaniesCount > 0) {
      return t('employerDashboard.subtitle_pending_only', { count: pendingCompaniesCount })
    }
    return t('employerDashboard.subtitle_caught_up')
  }

  const displayName =
    profile?.first_name?.trim() ||
    user?.email?.split('@')[0] ||
    ''

  const hasProfileName = Boolean(profile?.first_name?.trim() && profile?.last_name?.trim())
  const setupSteps = [
    { label: t('employerDashboard.step_profile'), done: hasProfileName, to: '/profile' },
    { label: t('employerDashboard.step_company'), done: companies.length > 0, to: '/dashboard/company/new' },
    { label: t('employerDashboard.step_first_job'), done: jobs.length > 0, to: '/new' },
  ]
  const completedSteps = setupSteps.filter((s) => s.done).length
  const setupProgress = Math.round((completedSteps / setupSteps.length) * 100)

  const jobStatusMeta = (status) => {
    if (status === 'activ') {
      return { tone: 'accepted', label: t('employerJobs.status_activ', { defaultValue: 'Active' }) }
    }
    if (status === 'suspendat') {
      return { tone: 'interview', label: t('employerJobs.status_suspendat', { defaultValue: 'Paused' }) }
    }
    return { tone: 'expired', label: t('employerJobs.status_inchis', { defaultValue: 'Closed' }) }
  }

  return (
    <div className="emp-page">
      <header className="emp-header">
        <div>
          <p className="emp-eyebrow">{t('employerDashboard.eyebrow')}</p>
          <h1 className="emp-title">{t('employerDashboard.welcome', { name: displayName })}</h1>
          {loading || companiesLoading ? (
            <div className="emp-subtitle-skeleton" aria-hidden="true" />
          ) : (
            <p className="emp-subtitle">{getDynamicSubtitle()}</p>
          )}
        </div>

        <div className="emp-header__actions">
          <Link to="/dashboard/company/new" className="emp-btn emp-btn--secondary">
            + {t('employerDashboard.add_company')}
          </Link>
          <Link to="/new" className="emp-btn emp-btn--primary">
            + {t('nav.post_job', { defaultValue: 'Post a job' })}
          </Link>
        </div>
      </header>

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

      {/* KPI Cards */}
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
                {!loading && (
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

        <Link to="/jobs" className="emp-kpi-card">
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
                {!loading && (
                  <>
                    {' · '}
                    <span className={newApplications > 0 ? 'emp-kpi-card__highlight' : ''}>
                      {newApplications} {t('employerDashboard.new_label', { defaultValue: 'new' })}
                    </span>
                  </>
                )}
              </span>
            </div>
          </div>
          <span className="emp-kpi-card__arrow" aria-hidden="true">→</span>
        </Link>

        <Link to="/dashboard/companies" className="emp-kpi-card">
          <div className="emp-kpi-card__left">
            <span className={`emp-kpi-card__icon ${pendingCompaniesCount > 0 ? 'emp-kpi-card__icon--amber' : ''}`} aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M9 22V12h6v10" />
              </svg>
            </span>
            <div className="emp-kpi-card__body">
              <span className="emp-kpi-card__value">{companiesLoading ? '—' : companies.length}</span>
              <span className="emp-kpi-card__meta">
                {t('employerDashboard.kpi_companies', { defaultValue: 'Companies' })}
                {!companiesLoading && companies.length > 0 && (
                  <>
                    {' · '}
                    {pendingCompaniesCount > 0
                      ? `${pendingCompaniesCount} ${t('employerDashboard.pending_label', { defaultValue: 'pending' })}`
                      : `${verifiedCompaniesCount} ${t('employerDashboard.verified_label', { defaultValue: 'verified' })}`}
                  </>
                )}
              </span>
            </div>
          </div>
          <span className="emp-kpi-card__arrow" aria-hidden="true">→</span>
        </Link>
      </section>

      {/* Main 3-column unified grid (2 cols left + 1 col right) */}
      <div className="emp-dash-grid">
        <div className="emp-dash-main">
          {/* Recent job listings */}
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
            ) : jobs.length === 0 ? (
              <div className="emp-empty">
                <p className="emp-empty__desc">
                  {t('employerDashboard.no_jobs_yet', { defaultValue: 'You have not posted any jobs yet.' })}
                </p>
                <Link to="/new" className="emp-btn emp-btn--primary emp-btn--sm">
                  + {t('nav.post_job', { defaultValue: 'Post a job' })}
                </Link>
              </div>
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

          {/* Recent incoming applications */}
          <section className="emp-card">
            <div className="emp-card__header">
              <h2 className="emp-card__title">
                {t('employerDashboard.recent_apps_title', { defaultValue: 'Recent incoming applications' })}
              </h2>
            </div>

            {loading ? (
              <div className="emp-empty">{t('common.loading', { defaultValue: 'Loading...' })}</div>
            ) : applications.length === 0 ? (
              <div className="emp-empty">
                <p className="emp-empty__desc">
                  {t('employerDashboard.no_recent_apps', { defaultValue: 'No applications received yet.' })}
                </p>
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
                            <Link
                              to={jobId ? `/dashboard/jobs/${jobId}/applications` : '/jobs'}
                              className="emp-card__link"
                            >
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
        </div>

        <div className="emp-dash-side">
          {/* Setup Checklist */}
          {completedSteps < setupSteps.length && (
            <section className="emp-card emp-setup">
              <div className="emp-setup__top">
                <h2 className="emp-card__title">{t('employerDashboard.setup_title', { defaultValue: 'Getting started' })}</h2>
                <span className="emp-row__meta">{setupProgress}%</span>
              </div>
              <div className="emp-setup__bar" role="progressbar" aria-valuenow={setupProgress} aria-valuemin={0} aria-valuemax={100}>
                <div className="emp-setup__fill" style={{ width: `${setupProgress}%` }} />
              </div>
              <div className="emp-list" style={{ gap: '8px' }}>
                {setupSteps.map((step) => (
                  <Link
                    key={step.label}
                    to={step.to}
                    className={`emp-setup__step ${step.done ? 'emp-setup__step--done' : ''}`}
                  >
                    <span aria-hidden="true">{step.done ? '✓' : '○'}</span>
                    <span>{step.label}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Your companies */}
          <section className="emp-card">
            <div className="emp-card__header">
              <h2 className="emp-card__title">{t('employerDashboard.your_companies_title', { defaultValue: 'Your companies' })}</h2>
              <Link to="/dashboard/companies" className="emp-card__link">
                {t('employerDashboard.manage_companies', { defaultValue: 'Manage' })} →
              </Link>
            </div>

            {companiesLoading ? (
              <div className="emp-empty">{t('common.loading', { defaultValue: 'Loading...' })}</div>
            ) : companies.length === 0 ? (
              <div className="emp-empty">
                <p className="emp-empty__desc">{t('employerDashboard.no_companies', { defaultValue: 'You have not added any company yet.' })}</p>
                <Link to="/dashboard/company/new" className="emp-btn emp-btn--primary emp-btn--sm">
                  + {t('employerDashboard.add_company')}
                </Link>
              </div>
            ) : (
              <div className="emp-list">
                {companies.map((company) => (
                  <Link
                    key={company.id}
                    to={`/dashboard/company/${company.id}`}
                    className="emp-row emp-row--clickable"
                  >
                    <div className="emp-row__main">
                      <CompanyAvatar name={company.name} size="sm" />
                      <div className="emp-row__text">
                        <p className="emp-row__title">{company.name}</p>
                        <p
                          className="emp-row__meta emp-row__meta--nowrap"
                          title={`${t('companies.col_cui', { defaultValue: 'Tax ID' })}: ${company.cui || '—'}`}
                        >
                          {t('companies.col_cui', { defaultValue: 'Tax ID' })}: {company.cui || '—'}
                        </p>
                      </div>
                    </div>
                    <div className="emp-row__right">
                      <CompanyStatusBadge status={company.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Hiring pipeline */}
          <section className="emp-card">
            <div className="emp-card__header">
              <h2 className="emp-card__title">{t('employerDashboard.pipeline_title')}</h2>
              <span className="emp-row__meta">{totalApplications}</span>
            </div>

            <div className="emp-pipeline">
              {totalApplications === 0 ? (
                <>
                  <div className="emp-pipeline__bar" aria-hidden="true" />
                  <p className="emp-empty__desc" style={{ marginBottom: '12px' }}>
                    {t('employerDashboard.pipeline_empty')}
                  </p>
                  <Link to="/new" className="emp-card__link">
                    {t('nav.post_job', { defaultValue: 'Post a job' })} →
                  </Link>
                </>
              ) : (
                <>
                  <div className="emp-pipeline__bar" role="img" aria-label={t('employerDashboard.pipeline_title')}>
                    {[
                      { key: 'new', count: pipelineCounts.new },
                      { key: 'viewed', count: pipelineCounts.viewed },
                      { key: 'interview', count: pipelineCounts.interview },
                      { key: 'accepted', count: pipelineCounts.accepted },
                    ]
                      .filter((s) => s.count > 0)
                      .map((s) => (
                        <div
                          key={s.key}
                          className={`emp-pipeline__seg emp-pipeline__seg--${s.key}`}
                          style={{ width: `${(s.count / totalApplications) * 100}%` }}
                        />
                      ))}
                  </div>

                  <div className="emp-pipeline__legend">
                    <div className="emp-pipeline__item">
                      <span className="emp-pipeline__item-left">
                        <span className="emp-pipeline__dot emp-pipeline__dot--new" aria-hidden="true" />
                        <span>{t('employerDashboard.app_status_noua', { defaultValue: 'New' })}</span>
                      </span>
                      <span className="emp-pipeline__count">{pipelineCounts.new}</span>
                    </div>
                    <div className="emp-pipeline__item">
                      <span className="emp-pipeline__item-left">
                        <span className="emp-pipeline__dot emp-pipeline__dot--viewed" aria-hidden="true" />
                        <span>{t('employerDashboard.app_status_vizualizata', { defaultValue: 'Viewed' })}</span>
                      </span>
                      <span className="emp-pipeline__count">{pipelineCounts.viewed}</span>
                    </div>
                    <div className="emp-pipeline__item">
                      <span className="emp-pipeline__item-left">
                        <span className="emp-pipeline__dot emp-pipeline__dot--interview" aria-hidden="true" />
                        <span>{t('dashboard.recentApplications.status_interview', { defaultValue: 'Interview' })}</span>
                      </span>
                      <span className="emp-pipeline__count">{pipelineCounts.interview}</span>
                    </div>
                    <div className="emp-pipeline__item">
                      <span className="emp-pipeline__item-left">
                        <span className="emp-pipeline__dot emp-pipeline__dot--accepted" aria-hidden="true" />
                        <span>{t('candidateApplications.status.acceptata', { defaultValue: 'Accepted' })}</span>
                      </span>
                      <span className="emp-pipeline__count">{pipelineCounts.accepted}</span>
                    </div>
                  </div>

                  <div className="emp-pipeline__footer">
                    {newApplications > 0 && firstJobWithNew ? (
                      <Link to={`/dashboard/jobs/${firstJobWithNew.id}/applications`} className="emp-card__link">
                        {t('employerDashboard.pipeline_review', { count: newApplications })} →
                      </Link>
                    ) : (
                      <span>{t('employerDashboard.pipeline_reviewed', { percent: reviewedPercent })}</span>
                    )}
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
