import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import EmptyState from './EmptyState'

function initials(name = '') {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '—'
}

function applicationStatus(application, t) {
  if (application.status === 'expirata') return { label: t('dashboard.recentApplications.status_expired'), tone: 'expired' }
  if (application.status === 'respinsa') return { label: t('dashboard.recentApplications.status_rejected'), tone: 'rejected' }
  const hasInterview = (application.interviews || []).some(interview => interview.status !== 'respins')
  if (hasInterview) return { label: t('dashboard.recentApplications.status_interview'), tone: 'interview' }
  if (application.status === 'acceptata') return { label: t('dashboard.recentApplications.status_offer'), tone: 'offer' }
  if (application.status === 'vizualizata') return { label: t('dashboard.recentApplications.status_viewed'), tone: 'viewed' }
  return { label: t('dashboard.recentApplications.status_sent'), tone: 'sent' }
}

function formatDate(value, locale) {
  const date = new Date(value)
  const diffDays = Math.round((date - Date.now()) / 86400000) || 0
  if (diffDays > -2) return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(diffDays, 'day')
  const sameYear = date.getFullYear() === new Date().getFullYear()
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
}

export default function RecentApplications({ applications = [], loading, error, onRetry }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage?.startsWith('en') ? 'en-US' : 'ro-RO'

  return (
    <section className="dashboard-panel dashboard-applications" aria-labelledby="recent-applications-title">
      <div className="dashboard-panel__header">
        <h2 id="recent-applications-title">{t('dashboard.recentApplications.title')}</h2>
        <Link to="/applications" className="dashboard-text-link">{t('dashboard.view_all')} <span aria-hidden="true">→</span></Link>
      </div>

      {error ? (
        <div className="dashboard-inline-error" role="alert">
          <span>{t('dashboard.recentApplications.load_error')}</span>
          <button type="button" onClick={onRetry}>{t('dashboard.stats.retry')}</button>
        </div>
      ) : loading ? (
        <div className="dashboard-applications__skeleton" aria-label={t('dashboard.recentApplications.loading')}>
          {[0, 1, 2].map(row => <div key={row} className="dashboard-skeleton-row"><span /><span /><span /><span /></div>)}
        </div>
      ) : applications.length === 0 ? (
        <EmptyState
          title={t('dashboard.recentApplications.empty_title')}
          description={t('dashboard.recentApplications.empty_desc')}
          actionLabel={t('dashboard.recentApplications.empty_action')}
          actionTo="/job-board"
          icon="applications"
        />
      ) : (
        <div className="dashboard-table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th scope="col">{t('dashboard.recentApplications.col_company')}</th>
                <th scope="col">{t('dashboard.recentApplications.col_role')}</th>
                <th scope="col">{t('dashboard.recentApplications.col_status')}</th>
                <th scope="col">{t('dashboard.recentApplications.col_date')}</th>
              </tr>
            </thead>
            <tbody>
              {applications.slice(0, 4).map(application => {
                const job = application.jobs
                if (!job) return null
                const company = job.companies?.name || t('dashboard.recentApplications.company_fallback')
                const status = applicationStatus(application, t)
                return (
                  <tr key={application.id}>
                    <td data-label={t('dashboard.recentApplications.col_company')}>
                      <div className="dashboard-company-cell">
                        <span className="dashboard-company-avatar">{initials(company)}</span>
                        <span>{company}</span>
                      </div>
                    </td>
                    <td data-label={t('dashboard.recentApplications.col_role')}><Link className="dashboard-role-link" to={`/job-board/${job.id}`}>{job.title}</Link></td>
                    <td data-label={t('dashboard.recentApplications.col_status')}>
                      <Link
                        to={`/applications?id=${application.id}`}
                        className={`dashboard-status dashboard-status--${status.tone}`}
                        style={{ textDecoration: 'none' }}
                      >
                        {status.label}
                      </Link>
                    </td>
                    <td data-label={t('dashboard.recentApplications.col_date')} className="dashboard-date-cell">
  <time dateTime={application.created_at} title={new Date(application.created_at).toLocaleString(locale)}>{formatDate(application.created_at, locale)}</time>
</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}