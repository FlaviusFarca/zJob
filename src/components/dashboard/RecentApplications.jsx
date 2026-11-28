import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import EmptyState from './EmptyState'
import CompanyAvatar from '../CompanyAvatar'
import ApplicationStatusBadge from '../ApplicationStatusBadge'
import { formatShortDate, getLocaleTag } from '../../lib/jobFormatting'

function formatDate(value, locale) {
  const date = new Date(value)
  const diffDays = Math.round((date - Date.now()) / 86400000) || 0
  if (diffDays > -2) return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(diffDays, 'day')
  return formatShortDate(value, locale)
}

export default function RecentApplications({ applications = [], loading, error, onRetry }) {
  const { t, i18n } = useTranslation()
  const locale = getLocaleTag(i18n)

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
          {[0, 1, 2].map((row) => <div key={row} className="dashboard-skeleton-row"><span /><span /><span /><span /></div>)}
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
              {applications.slice(0, 6).map((application) => {
                const job = application.jobs
                if (!job) return null
                const company = job.companies?.name || t('dashboard.recentApplications.company_fallback')
                return (
                  <tr key={application.id}>
                    <td data-label={t('dashboard.recentApplications.col_company')}>
                      <div className="dashboard-company-cell">
                        <CompanyAvatar
                          name={company}
                          logoUrl={job.companies?.logo_url}
                          size="sm"
                        />
                        <span className="dashboard-company-cell__name">{company}</span>
                      </div>
                    </td>
                    <td data-label={t('dashboard.recentApplications.col_role')}>
                      <Link className="dashboard-role-link" to={`/applications?id=${application.id}`}>
                        {job.title}
                      </Link>
                    </td>
                    <td data-label={t('dashboard.recentApplications.col_status')}>
                      <ApplicationStatusBadge application={application} />
                    </td>
                    <td data-label={t('dashboard.recentApplications.col_date')} className="dashboard-date-cell">
                      <time dateTime={application.created_at} title={formatShortDate(application.created_at, locale)}>
                        {formatDate(application.created_at, locale)}
                      </time>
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
