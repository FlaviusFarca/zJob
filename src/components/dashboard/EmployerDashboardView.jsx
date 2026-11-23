import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../lib/AuthProvider'
import { supabase } from '../../lib/supabaseClient'
import { useTranslation } from 'react-i18next'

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

  const fetchStats = useCallback(async () => {
    if (!profile?.id) return
    setLoading(true)
    setError(false)
    try {
      const { data: memberRows, error: memErr } = await supabase
        .from('company_members')
        .select('company_id')
        .eq('user_id', profile.id)

      if (memErr) throw memErr

      const companyIds = (memberRows || []).map((r) => r.company_id)
      if (companyIds.length === 0) {
        setJobs([])
        setApplications([])
        setLoading(false)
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

      setJobs(jobsRes.data || [])
      setApplications(appsRes.data || [])
    } catch (err) {
      console.error('Error loading employer stats:', err)
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [profile?.id])

  useEffect(() => {
    fetchStats()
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

  const jobBadgeStyle = (status) => {
    if (status === 'activ') {
      return { label: t('employerDashboard.status_activ'), bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' }
    }
    if (status === 'suspendat') {
      return { label: t('employerDashboard.status_suspendat'), bg: '#fffbeb', color: '#b45309', border: '#fde68a' }
    }
    return { label: t('employerDashboard.status_inchis'), bg: '#f3f4f6', color: '#4b5563', border: '#e5e7eb' }
  }

  const appBadgeStyle = (status) => {
    const map = {
      noua: { label: t('employerDashboard.app_status_noua'), bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
      vizualizata: { label: t('employerDashboard.app_status_vizualizata'), bg: '#f3f4f6', color: '#374151', border: '#e5e7eb' },
      acceptata: { label: t('employerDashboard.app_status_acceptata'), bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
      respinsa: { label: t('employerDashboard.app_status_respinsa'), bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
      expirata: { label: t('employerDashboard.app_status_expirata'), bg: '#f9fafb', color: '#6b7280', border: '#e5e7eb' },
    }
    return map[status] || map.vizualizata
  }

  return (
    <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '32px 24px 64px' }}>
      {/* Header */}
      <header
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          marginBottom: '28px',
        }}
      >
        <div>
          <p style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.07em', color: '#059669', margin: '0 0 4px' }}>
            {t('employerDashboard.eyebrow')}
          </p>
          <h1 style={{ fontSize: '1.625rem', fontWeight: 700, color: '#111827', margin: 0, letterSpacing: '-0.02em' }}>
            {t('employerDashboard.welcome', { name: displayName })}
          </h1>
          <p style={{ fontSize: '0.9rem', color: '#6b7280', margin: '4px 0 0' }}>
            {t('employerDashboard.subtitle')}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <Link to="/dashboard/company/new" style={secondaryBtnStyle}>
            + {t('employerDashboard.add_company')}
          </Link>
          <Link to="/new" style={primaryBtnStyle}>
            + {t('employerDashboard.post_job')}
          </Link>
        </div>
      </header>

      {/* KPI Strip (4 metrici curate, fără iconițe încărcate) */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '14px',
          marginBottom: '24px',
        }}
      >
        <div style={statCardStyle}>
          <span style={statLabelStyle}>{t('employerDashboard.stat_active_jobs')}</span>
          <strong style={statValueStyle}>{loading ? '—' : activeJobsCount}</strong>
        </div>
        <div style={statCardStyle}>
          <span style={statLabelStyle}>{t('employerDashboard.stat_total_apps')}</span>
          <strong style={statValueStyle}>{loading ? '—' : totalApplications}</strong>
        </div>
        <div style={statCardStyle}>
          <span style={statLabelStyle}>{t('employerDashboard.stat_new_apps')}</span>
          <strong style={{ ...statValueStyle, color: newApplications > 0 ? '#059669' : '#111827' }}>
            {loading ? '—' : newApplications}
          </strong>
        </div>
        <div style={statCardStyle}>
          <span style={statLabelStyle}>{t('employerDashboard.stat_companies')}</span>
          <strong style={statValueStyle}>{companiesLoading ? '—' : companies.length}</strong>
        </div>
      </section>

      {companiesError && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            padding: '12px 16px',
            borderRadius: '8px',
            fontSize: '0.875rem',
            marginBottom: '20px',
          }}
        >
          <span>{companiesError}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #fca5a5',
                color: '#991b1b',
                borderRadius: '6px',
                padding: '4px 10px',
                fontSize: '0.8125rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {t('employerDashboard.retry')}
            </button>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            padding: '12px 16px',
            borderRadius: '8px',
            fontSize: '0.875rem',
            marginBottom: '20px',
          }}
        >
          <span>{t('employerDashboard.error_load')}</span>
          <button
            type="button"
            onClick={fetchStats}
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid #fca5a5',
              color: '#991b1b',
              borderRadius: '6px',
              padding: '4px 10px',
              fontSize: '0.8125rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {t('employerDashboard.retry')}
          </button>
        </div>
      )}

      {/* Grid principal: 2 coloane (Stânga: Joburi + Aplicări | Dreapta: Setup + Companii) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) 310px',
          gap: '22px',
          alignItems: 'start',
        }}
      >
        {/* Coloana stângă */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
          {/* Anunțuri recente */}
          <section style={panelStyle}>
            <div style={panelHeaderStyle}>
              <h2 style={panelTitleStyle}>{t('employerDashboard.recent_jobs_title')}</h2>
              <Link to="/jobs" style={linkStyle}>
                {t('employerDashboard.view_all_jobs')} →
              </Link>
            </div>

            {loading ? (
              <div style={{ padding: '32px 20px', textAlign: 'center', color: '#6b7280', fontSize: '0.875rem' }}>
                ...
              </div>
            ) : jobs.length === 0 ? (
              <div style={{ padding: '40px 24px', textAlign: 'center' }}>
                <p style={{ fontWeight: 600, fontSize: '0.95rem', color: '#111827', margin: '0 0 6px' }}>
                  {t('employerDashboard.empty_jobs_title')}
                </p>
                <p style={{ fontSize: '0.875rem', color: '#6b7280', margin: '0 0 18px' }}>
                  {t('employerDashboard.empty_jobs_desc')}
                </p>
                <Link to="/new" style={primaryBtnStyle}>
                  + {t('employerDashboard.post_first_job')}
                </Link>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: '#f9fafb' }}>
                      <th style={thStyle}>{t('employerDashboard.col_role')}</th>
                      <th style={thStyle}>{t('employerDashboard.col_status')}</th>
                      <th style={thStyle}>{t('employerDashboard.col_applicants')}</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>{t('employerDashboard.col_actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobs.slice(0, 5).map((job, idx) => {
                      const badge = jobBadgeStyle(job.status)
                      const appCount = job.applications?.length || 0
                      const loc =
                        [job.city, job.country].filter(Boolean).join(', ') ||
                        (job.work_mode === 'remote' || job.is_remote
                          ? t('employerDashboard.remote_label')
                          : t('employerDashboard.location_unspecified'))

                      return (
                        <tr
                          key={job.id}
                          style={{ borderBottom: idx === Math.min(jobs.length, 5) - 1 ? 'none' : '1px solid #f3f4f6' }}
                        >
                          <td style={tdStyle}>
                            <Link
                              to={`/job-board/${job.id}`}
                              style={{ fontWeight: 600, fontSize: '0.875rem', color: '#111827', textDecoration: 'none' }}
                            >
                              {job.title}
                            </Link>
                            <div style={{ fontSize: '0.78rem', color: '#6b7280', marginTop: '2px' }}>
                              {job.companies?.name} · {loc}
                            </div>
                          </td>
                          <td style={tdStyle}>
                            <span
                              style={{
                                display: 'inline-block',
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                padding: '2px 8px',
                                borderRadius: '999px',
                                backgroundColor: badge.bg,
                                color: badge.color,
                                border: `1px solid ${badge.border}`,
                              }}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td style={tdStyle}>
                            <span
                              style={{
                                fontSize: '0.8125rem',
                                fontWeight: 600,
                                color: appCount > 0 ? '#047857' : '#6b7280',
                              }}
                            >
                              {appCount}
                            </span>
                          </td>
                          <td style={{ ...tdStyle, textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <Link to={`/dashboard/jobs/${job.id}/applications`} style={linkStyle}>
                              {t('employerDashboard.review_apps')} →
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

          {/* Aplicări primite recent */}
          {applications.length > 0 && (
            <section style={panelStyle}>
              <div style={panelHeaderStyle}>
                <h2 style={panelTitleStyle}>{t('employerDashboard.recent_apps_title')}</h2>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: '#f9fafb' }}>
                      <th style={thStyle}>{t('employerDashboard.col_candidate')}</th>
                      <th style={thStyle}>{t('employerDashboard.col_applied_role')}</th>
                      <th style={thStyle}>{t('employerDashboard.col_status')}</th>
                      <th style={thStyle}>{t('employerDashboard.col_date')}</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>{t('employerDashboard.col_actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {applications.map((app, idx) => {
                      const candidateName = app.profiles
                        ? `${app.profiles.first_name || ''} ${app.profiles.last_name || ''}`.trim() ||
                          t('employerDashboard.candidate_fallback')
                        : t('employerDashboard.candidate_fallback')
                      const badge = appBadgeStyle(app.status)

                      return (
                        <tr
                          key={app.id}
                          style={{ borderBottom: idx === applications.length - 1 ? 'none' : '1px solid #f3f4f6' }}
                        >
                          <td style={tdStyle}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <span
                                style={{
                                  width: '28px',
                                  height: '28px',
                                  borderRadius: '999px',
                                  backgroundColor: '#ecfdf5',
                                  color: '#047857',
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                {candidateName.charAt(0).toUpperCase()}
                              </span>
                              <span style={{ fontWeight: 600, fontSize: '0.875rem', color: '#111827' }}>
                                {candidateName}
                              </span>
                            </div>
                          </td>
                          <td style={{ ...tdStyle, fontSize: '0.85rem', color: '#374151' }}>
                            {app.jobs?.title || '—'}
                          </td>
                          <td style={tdStyle}>
                            <span
                              style={{
                                display: 'inline-block',
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                padding: '2px 8px',
                                borderRadius: '999px',
                                backgroundColor: badge.bg,
                                color: badge.color,
                                border: `1px solid ${badge.border}`,
                              }}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td style={{ ...tdStyle, fontSize: '0.8rem', color: '#6b7280', whiteSpace: 'nowrap' }}>
                            {formatDate(app.created_at)}
                          </td>
                          <td style={{ ...tdStyle, textAlign: 'right', whiteSpace: 'nowrap' }}>
                            {app.jobs?.id ? (
                              <Link to={`/dashboard/jobs/${app.jobs.id}/applications`} style={linkStyle}>
                                {t('employerDashboard.review_apps')} →
                              </Link>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>

        {/* Coloana dreaptă: Setup & Companii */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Card progres configurare (afișat doar până la 100%, sau compact) */}
          {setupProgress < 100 && (
            <section style={{ ...panelStyle, padding: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <h2 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#111827', margin: 0 }}>
                  {t('employerDashboard.setup_title')}
                </h2>
                <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#059669' }}>
                  {setupProgress}%
                </span>
              </div>

              <div style={{ height: '6px', backgroundColor: '#e5e7eb', borderRadius: '999px', overflow: 'hidden', marginBottom: '14px' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${setupProgress}%`,
                    backgroundColor: '#059669',
                    borderRadius: '999px',
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>

              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {setupSteps.map((step) => (
                  <li key={step.label}>
                    <Link
                      to={step.to}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        border: '1px solid #f3f4f6',
                        backgroundColor: step.done ? '#f9fafb' : '#ffffff',
                        textDecoration: 'none',
                        fontSize: '0.835rem',
                        color: step.done ? '#6b7280' : '#111827',
                        fontWeight: step.done ? 400 : 500,
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            width: '16px',
                            height: '16px',
                            borderRadius: '999px',
                            border: step.done ? 'none' : '1.5px solid #d1d5db',
                            backgroundColor: step.done ? '#059669' : 'transparent',
                            color: '#ffffff',
                            fontSize: '0.68rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {step.done ? '✓' : ''}
                        </span>
                        <span style={{ textDecoration: step.done ? 'line-through' : 'none' }}>
                          {step.label}
                        </span>
                      </span>
                      {!step.done && <span style={{ color: '#9ca3af' }}>→</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Card companiile mele */}
          <section style={{ ...panelStyle, padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h2 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#111827', margin: 0 }}>
                {t('employerDashboard.companies_card_title')}
              </h2>
              <Link to="/dashboard/companies" style={linkStyle}>
                {t('employerDashboard.manage_companies')}
              </Link>
            </div>

            {companies.length === 0 ? (
              <p style={{ fontSize: '0.85rem', color: '#6b7280', margin: 0 }}>
                {t('employerDashboard.no_companies')}
              </p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {companies.map((c) => (
                  <li
                    key={c.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      backgroundColor: '#f9fafb',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {c.name}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>
                        CUI: {c.cui}
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        padding: '2px 7px',
                        borderRadius: '999px',
                        backgroundColor: c.status === 'verified' || c.status === 'approved' ? '#ecfdf5' : '#fffbeb',
                        color: c.status === 'verified' || c.status === 'approved' ? '#047857' : '#b45309',
                      }}
                    >
                      {c.status === 'verified' || c.status === 'approved'
                        ? t('employerProfile.status_verified')
                        : t('employerProfile.status_pending')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}

const statCardStyle = {
  backgroundColor: '#ffffff',
  border: '1px solid #e5e7eb',
  borderRadius: '10px',
  padding: '16px 20px',
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
}

const statLabelStyle = {
  fontSize: '0.8125rem',
  fontWeight: 500,
  color: '#6b7280',
}

const statValueStyle = {
  fontSize: '1.625rem',
  fontWeight: 700,
  color: '#111827',
  lineHeight: 1.1,
}

const panelStyle = {
  backgroundColor: '#ffffff',
  border: '1px solid #e5e7eb',
  borderRadius: '10px',
  overflow: 'hidden',
}

const panelHeaderStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '16px 20px',
  borderBottom: '1px solid #f3f4f6',
}

const panelTitleStyle = {
  fontSize: '0.975rem',
  fontWeight: 700,
  color: '#111827',
  margin: 0,
}

const thStyle = {
  padding: '10px 18px',
  fontSize: '0.72rem',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: '#6b7280',
}

const tdStyle = {
  padding: '13px 18px',
  verticalAlign: 'middle',
}

const linkStyle = {
  fontSize: '0.8125rem',
  fontWeight: 600,
  color: '#059669',
  textDecoration: 'none',
}

const primaryBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: '#059669',
  color: '#ffffff',
  fontWeight: 600,
  fontSize: '0.875rem',
  padding: '9px 16px',
  borderRadius: '8px',
  textDecoration: 'none',
}

const secondaryBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: '#ffffff',
  color: '#111827',
  fontWeight: 600,
  fontSize: '0.875rem',
  padding: '9px 16px',
  borderRadius: '8px',
  border: '1px solid #d1d5db',
  textDecoration: 'none',
}