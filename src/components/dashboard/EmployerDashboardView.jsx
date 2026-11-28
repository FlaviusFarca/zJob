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
  const totalApplications = jobs.reduce((acc, j) => acc + (j.applications?.length || 0), 0)
  const newApplications = jobs.reduce(
    (acc, j) => acc + (j.applications?.filter((a) => a.status === 'noua').length || 0),
    0
  )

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

  return (
    <div className="emp-page">
      <header className="emp-header">
        <div>
          <p className="emp-eyebrow">{t('employerDashboard.eyebrow')}</p>
          <h1 className="emp-title">{t('employerDashboard.welcome', { name: displayName })}</h1>
          <p className="emp-subtitle">{t('employerDashboard.subtitle')}</p>
        </div>

        <div className="emp-header__actions">
          <Link to="/dashboard/company/new" className="emp-btn emp-btn--secondary">
            + {t('employerDashboard.add_company')}
          </Link>
          <Link to="/new" className="emp-btn emp-btn--primary">
            + {t('dashboard.employer.post_job', { defaultValue: 'Post a job' })}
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
          <div className="emp-kpi-card__top">
            <span className="emp-kpi-card__label">{t('employerDashboard.kpi_active_jobs', { defaultValue: 'Active jobs' })}</span>
            <span className="emp-kpi-card__icon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="7" width="20" height="14" rx="2" />
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
              </svg>
            </span>
          </div>
          <div className="emp-kpi-card__bottom">
            <span className="emp-kpi-card__value">{loading ? '—' : activeJobsCount}</span>
            <span className="emp-kpi-card__arrow" aria-hidden="true">→</span>
          </div>
        </Link>

        <Link to="/jobs" className="emp-kpi-card">
          <div className="emp-kpi-card__top">
            <span className="emp-kpi-card__label">
              {t('employerDashboard.kpi_applications', { defaultValue: 'Total applications' })}
              {!loading && newApplications > 0 ? ` (${newApplications} ${t('employerDashboard.new_label', { defaultValue: 'new' })})` : ''}
            </span>
            <span className="emp-kpi-card__icon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </span>
          </div>
          <div className="emp-kpi-card__bottom">
            <span className="emp-kpi-card__value">{loading ? '—' : totalApplications}</span>
            <span className="emp-kpi-card__arrow" aria-hidden="true">→</span>
          </div>
        </Link>

        <Link to="/dashboard/companies" className="emp-kpi-card">
          <div className="emp-kpi-card__top">
            <span className="emp-kpi-card__label">{t('employerDashboard.kpi_companies', { defaultValue: 'Companies' })}</span>
            <span className="emp-kpi-card__icon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M9 22V12h6v10" />
              </svg>
            </span>
          </div>
          <div className="emp-kpi-card__bottom">
            <span className="emp-kpi-card__value">{companiesLoading ? '—' : companies.length}</span>
            <span className="emp-kpi-card__arrow" aria-hidden="true">→</span>
          </div>
        </Link>
      </section>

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
          <div className="emp-setup__steps">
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

      {/* Main 2-column grid */}
      <div className="emp-dash-grid">
        {/* Recent incoming applications */}
        <section className="emp-card">
          <div className="emp-card__header">
            <h2 className="emp-card__title">{t('employerDashboard.recent_apps_title', { defaultValue: 'Recent incoming applications' })}</h2>
            <Link to="/jobs" className="emp-card__link">
              {t('employerDashboard.view_all_jobs', { defaultValue: 'All jobs' })} →
            </Link>
          </div>

          {loading ? (
            <div className="emp-empty">{t('common.loading', { defaultValue: 'Loading...' })}</div>
          ) : applications.length === 0 ? (
            <div className="emp-empty">
              <p className="emp-empty__desc">{t('employerDashboard.no_recent_apps', { defaultValue: 'No applications received yet.' })}</p>
            </div>
          ) : (
            <div className="emp-list">
              {applications.map((app) => {
                const firstName = app.profiles?.first_name || ''
                const lastName = app.profiles?.last_name || ''
                const fullName = `${firstName} ${lastName}`.trim() || t('employerDashboard.anonymous_candidate', { defaultValue: 'Candidate' })
                const jobId = app.jobs?.id
                return (
                  <Link
                    key={app.id}
                    to={jobId ? `/dashboard/jobs/${jobId}/applications` : '/jobs'}
                    className="emp-row emp-row--clickable"
                  >
                    <div className="emp-row__main">
                      <span className="emp-cand-avatar" aria-hidden="true">
                        {getCandidateInitials(firstName, lastName)}
                      </span>
                      <div className="emp-row__text">
                        <p className="emp-row__title">{fullName}</p>
                        <p className="emp-row__meta">
                          {app.jobs?.title || '—'} · {formatDate(app.created_at)}
                        </p>
                      </div>
                    </div>
                    <div className="emp-row__right">
                      <ApplicationStatusBadge status={app.status === 'interviu' ? 'interviews' : app.status} />
                      <span className="emp-card__link">
                        {t('employerDashboard.review_action', { defaultValue: 'Review' })} →
                      </span>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </section>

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
                      <p className="emp-row__meta">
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
      </div>
    </div>
  )
}
