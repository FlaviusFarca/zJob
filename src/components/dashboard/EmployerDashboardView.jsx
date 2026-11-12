import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../lib/AuthProvider'
import { supabase } from '../../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import DashboardIcon from './DashboardIcon'
import StatCard from './StatCard'
import EmptyState from './EmptyState'
import StatusBadge from '../StatusBadge'

function capitalizeName(name) {
  if (!name) return 'Angajator'
  return name.charAt(0).toLocaleUpperCase('ro-RO') + name.slice(1)
}

function formatDate(dateStr, locale = 'ro-RO') {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
}

function jobStatusBadge(status) {
  if (status === 'activ') return { label: 'Activ', tone: 'offer' }
  if (status === 'suspendat') return { label: 'Suspendat', tone: 'interview' }
  if (status === 'inchis') return { label: 'Închis', tone: 'sent' }
  return { label: status || '—', tone: 'sent' }
}

export default function EmployerDashboardView({ companies = [], loading: companiesLoading = false }) {
  const { profile } = useAuth()
  const { t, i18n } = useTranslation()
  const [jobs, setJobs] = useState([])
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const fetchStats = async () => {
    setLoading(true)
    setError(false)
    try {
      const [jobsRes, appsRes] = await Promise.all([
        supabase
          .from('jobs')
          .select(`
            id, title, city, country, work_mode, is_remote, job_type, status, created_at,
            companies ( id, name ),
            applications ( id, status, candidate_id )
          `)
          .order('created_at', { ascending: false }),
        supabase
          .from('applications')
          .select(`
            id, status, created_at,
            jobs ( id, title, companies ( name ) ),
            profiles ( first_name, last_name )
          `)
          .order('created_at', { ascending: false })
          .limit(6),
      ])

      if (jobsRes.error) throw jobsRes.error
      if (appsRes.error) throw appsRes.error

      setJobs(jobsRes.data || [])
      setApplications(appsRes.data || [])
    } catch (err) {
      console.error('Eroare la încărcarea datelor angajator:', err)
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStats()
  }, [])

  const activeJobsCount = jobs.filter((j) => j.status === 'activ').length
  const totalApplications = jobs.reduce((acc, j) => acc + (j.applications?.length || 0), 0)
  const newApplications = applications.filter((a) => a.status === 'noua').length

  const hasVerifiedCompany = companies.some((c) => c.status === 'verified')
  const onboardingSteps = [
    { label: t('dashboard.onboarding.profile', 'Profil complet'), done: !!profile?.company_profile_complete, to: '/dashboard/settings' },
    { label: t('dashboard.onboarding.company', 'Adaugă prima firmă'), done: companies.length > 0, to: '/dashboard/company/new' },
    { label: t('dashboard.onboarding.verify', 'Verifică firma cu CUI'), done: hasVerifiedCompany, to: companies.length ? '/dashboard/companies' : '/dashboard/company/new' },
    { label: t('dashboard.onboarding.first_job', 'Publică primul job'), done: activeJobsCount > 0, to: '/dashboard/jobs/new' },
  ]
  const completedSteps = onboardingSteps.filter((s) => s.done).length
  const onboardingProgress = Math.round((completedSteps / onboardingSteps.length) * 100)
  const progressTone = onboardingProgress < 50 ? 'amber' : onboardingProgress < 100 ? 'emerald' : 'green'

  const locale = i18n.resolvedLanguage?.startsWith('en') ? 'en-GB' : 'ro-RO'

  return (
    <div className="candidate-dashboard">
      {/* Welcome header like candidate view */}
      <header className="candidate-dashboard__welcome">
        <div>
          <p className="candidate-dashboard__eyebrow">
            {t('dashboard.employer.company_space', 'SPAȚIUL COMPANIEI').toUpperCase()}
          </p>
          <h1>
            {t('dashboard.candidate.welcome', { name: capitalizeName(profile?.first_name) })}
          </h1>
          <p className="candidate-dashboard__subtitle">
            {t('dashboard.employer.manage_desc', 'Gestionează anunțurile și profilurile companiilor tale.')}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Link to="/dashboard/jobs/new" className="candidate-dashboard__search-button">
            <DashboardIcon name="briefcase" size={17} />
            {t('dashboard.employer.post_job', 'Postează un job')}
          </Link>
          <Link
            to="/dashboard/company/new"
            className="candidate-dashboard__search-button"
            style={{
              background: '#fff',
              color: 'var(--c-dark)',
              borderColor: 'var(--c-border)',
              boxShadow: 'none'
            }}
          >
            <DashboardIcon name="building" size={17} />
            {t('dashboard.add_company', 'Adaugă firmă')}
          </Link>
        </div>
      </header>

      {/* 3 Stat Cards */}
      <section className="candidate-dashboard__stats" aria-label="Statistici angajator">
        <StatCard
          label={t('dashboard.active_jobs', 'Joburi Active')}
          value={activeJobsCount}
          icon="briefcase"
          tone="blue"
          loading={loading}
        />
        <StatCard
          label={t('dashboard.onboarding.applications', 'Total Aplicații')}
          value={totalApplications}
          icon="file"
          tone="amber"
          loading={loading}
        />
        <StatCard
          label={t('dashboard.onboarding.new_applications', 'Aplicații Noi')}
          value={newApplications}
          icon="applications"
          tone="green"
          loading={loading}
        />
      </section>

      {error && (
        <div className="dashboard-inline-error" role="alert">
          <span>{t('dashboard.stats.error_load', 'A apărut o problemă la încărcarea datelor.')}</span>
          <button type="button" onClick={fetchStats}>
            {t('dashboard.stats.retry', 'Reîncearcă')}
          </button>
        </div>
      )}

      {/* Main Grid: 2 cols jobs list + 1 col checklist */}
      <div className="candidate-dashboard__main-grid">
        {/* Recent Jobs Panel */}
        <section className="dashboard-panel dashboard-applications" aria-labelledby="recent-jobs-title">
          <div className="dashboard-panel__header">
            <h2 id="recent-jobs-title">Anunțuri recente</h2>
            <Link to="/dashboard/jobs" className="dashboard-text-link">
              {t('employerJobs.title', 'Vezi toate')} <span aria-hidden="true">→</span>
            </Link>
          </div>

          {loading ? (
            <div className="dashboard-applications__skeleton" aria-label="Se încarcă anunțurile">
              {[0, 1, 2].map((row) => (
                <div key={row} className="dashboard-skeleton-row">
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <EmptyState
              title="Nu ai încă anunțuri publicate"
              description="Postează primul tău anunț de angajare pentru a primi candidaturi."
              actionLabel="Postează primul job"
              actionTo="/dashboard/jobs/new"
              icon="briefcase"
            />
          ) : (
            <div className="dashboard-table-wrap">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th scope="col">Titlu job</th>
                    <th scope="col">Companie</th>
                    <th scope="col">Status</th>
                    <th scope="col">Aplicații</th>
                    <th scope="col" style={{ textAlign: 'right' }}>Acțiuni</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.slice(0, 5).map((job) => {
                    const statusInfo = jobStatusBadge(job.status)
                    const appCount = job.applications?.length || 0
                    return (
                      <tr key={job.id}>
                        <td data-label="Titlu job">
                          <Link to={`/jobs/${job.id}`} className="dashboard-role-link">
                            {job.title}
                          </Link>
                          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                            {[job.city, job.country].filter(Boolean).join(', ') || (job.work_mode === 'remote' || job.is_remote ? 'Remote' : 'Locație nespecificată')}
                          </div>
                        </td>
                        <td data-label="Companie">
                          <span style={{ fontWeight: 550, color: '#334155' }}>
                            {job.companies?.name || '—'}
                          </span>
                        </td>
                        <td data-label="Status">
                          <span className={`dashboard-status dashboard-status--${statusInfo.tone}`}>
                            {statusInfo.label}
                          </span>
                        </td>
                        <td data-label="Aplicații">
                          <strong style={{ color: appCount > 0 ? 'var(--c-dark)' : '#94a3b8' }}>
                            {appCount}
                          </strong>
                        </td>
                        <td data-label="Acțiuni" style={{ textAlign: 'right' }}>
                          <Link
                            to={`/dashboard/jobs/${job.id}/applications`}
                            className="dashboard-text-link"
                          >
                            Candidaturi →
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

        {/* Onboarding Checklist Panel */}
        <section className="dashboard-panel dashboard-profile-checklist" aria-labelledby="emp-checklist-title">
          <div className="dashboard-panel__header">
            <h2 id="emp-checklist-title">{t('dashboard.onboarding.title', 'Configurare cont angajator')}</h2>
          </div>
          <div className="dashboard-profile-progress">
            <div className="dashboard-profile-progress__copy">
              <span>{t('dashboard.checklist.profile_completed', 'Progres configurare')}</span>
              <strong className={`dashboard-profile-progress__value dashboard-profile-progress__value--${progressTone}`}>
                {onboardingProgress}%{onboardingProgress === 100 && <DashboardIcon name="check" size={16} />}
              </strong>
            </div>
            <div
              className="dashboard-progress-track"
              role="progressbar"
              aria-label="Progres configurare"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={onboardingProgress}
            >
              <span
                className={`dashboard-progress-track__fill dashboard-progress-track__fill--${progressTone}`}
                style={{ width: `${onboardingProgress}%` }}
              />
            </div>
          </div>

          <ul className="dashboard-checklist">
            {onboardingSteps.map((step) => (
              <li key={step.label}>
                <Link
                  to={step.to}
                  className={`dashboard-checklist__item ${step.done ? 'dashboard-checklist__item--complete' : ''}`}
                >
                  <span className="dashboard-checklist__state">
                    {step.done ? <DashboardIcon name="check" size={15} /> : <span aria-hidden="true" />}
                  </span>
                  <span>{step.label}</span>
                  <DashboardIcon name="arrow" size={16} className="dashboard-checklist__arrow" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Recent Candidate Applications for Employer's Jobs */}
      {applications.length > 0 && (
        <section className="dashboard-panel" aria-labelledby="candidate-apps-title">
          <div className="dashboard-panel__header">
            <h2 id="candidate-apps-title">Candidaturi primite recent</h2>
            <Link to="/dashboard/jobs" className="dashboard-text-link">
              Vezi toate joburile <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="dashboard-table-wrap">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th scope="col">Candidat</th>
                  <th scope="col">Job aplicat</th>
                  <th scope="col">Status</th>
                  <th scope="col">Dată aplicare</th>
                  <th scope="col" style={{ textAlign: 'right' }}>Detalii</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((app) => {
                  const candidateName = app.profiles
                    ? `${app.profiles.first_name || ''} ${app.profiles.last_name || ''}`.trim() || 'Candidat'
                    : 'Candidat'
                  return (
                    <tr key={app.id}>
                      <td data-label="Candidat">
                        <div className="dashboard-company-cell">
                          <span className="dashboard-company-avatar">
                            {candidateName.charAt(0).toUpperCase()}
                          </span>
                          <span style={{ fontWeight: 600, color: '#1e293b' }}>
                            {candidateName}
                          </span>
                        </div>
                      </td>
                      <td data-label="Job aplicat">
                        <span style={{ color: '#334155', fontWeight: 500 }}>
                          {app.jobs?.title || '—'}
                        </span>
                      </td>
                      <td data-label="Status">
                        <span className={`dashboard-status dashboard-status--${app.status === 'noua' ? 'sent' : app.status === 'acceptata' ? 'offer' : app.status === 'respinsa' ? 'rejected' : 'viewed'}`}>
                          {app.status === 'noua' ? 'Nouă' : app.status === 'acceptata' ? 'Acceptată' : app.status === 'respinsa' ? 'Respinsă' : 'Vizualizată'}
                        </span>
                      </td>
                      <td data-label="Dată aplicare" className="dashboard-date-cell">
                        {formatDate(app.created_at, locale)}
                      </td>
                      <td data-label="Detalii" style={{ textAlign: 'right' }}>
                        {app.jobs?.id ? (
                          <Link
                            to={`/dashboard/jobs/${app.jobs.id}/applications`}
                            className="dashboard-text-link"
                          >
                            Revizuiește →
                          </Link>
                        ) : '—'}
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
  )
}
