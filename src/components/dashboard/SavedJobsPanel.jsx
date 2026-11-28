import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import CompanyAvatar from '../CompanyAvatar'
import { formatJobSalary, getLocaleTag } from '../../lib/jobFormatting'

export default function SavedJobsPanel({ items, loading, onUnsave }) {
  const { t, i18n } = useTranslation()
  const locale = getLocaleTag(i18n)
  if (loading || items.length === 0) return null

  return (
    <section className="dashboard-panel" aria-labelledby="saved-jobs-title">
      <div className="dashboard-panel__header">
        <h2 id="saved-jobs-title">{t('dashboard.savedJobs.title')}</h2>
        <Link to="/saved-jobs" className="dashboard-text-link">{t('dashboard.view_all')} <span aria-hidden="true">→</span></Link>
      </div>
      <ul className="dashboard-saved-list">
        {items.slice(0, 3).map(({ jobs: job }) => {
          const location = [job.city, job.country].filter(Boolean).join(', ')
          const metaLine = [job.companies?.name, location].filter(Boolean).join(' · ')
          const salaryText = formatJobSalary(job, locale, t)

          return (
            <li key={job.id}>
              <Link to={`/job-board/${job.id}`} className="dashboard-saved-list__link">
                <CompanyAvatar
                  name={job.companies?.name}
                  logoUrl={job.companies?.logo_url}
                  size="sm"
                  className="shrink-0"
                />
                <div className="dashboard-saved-list__content min-w-0 flex-1">
                  <strong className="dashboard-saved-list__title">{job.title}</strong>
                  {metaLine && <span className="dashboard-saved-list__meta truncate">{metaLine}</span>}
                  {salaryText && <span className="dashboard-saved-list__salary">{salaryText}</span>}
                </div>
                <span className="dashboard-saved-list__chevron shrink-0" aria-hidden="true">→</span>
              </Link>
              <button
                type="button"
                className="dashboard-saved-list__remove"
                aria-label={t('dashboard.savedJobs.remove', 'Remove from saved')}
                title={t('dashboard.savedJobs.remove', 'Remove from saved')}
                onClick={(event) => onUnsave(event, job.id)}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8" /></svg>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
