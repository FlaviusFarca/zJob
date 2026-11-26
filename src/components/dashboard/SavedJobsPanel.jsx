import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export default function SavedJobsPanel({ items, loading, onUnsave }) {
  const { t } = useTranslation()
  if (loading || items.length === 0) return null
  return (
    <section className="dashboard-panel" aria-labelledby="saved-jobs-title">
      <div className="dashboard-panel__header">
        <h2 id="saved-jobs-title">{t('dashboard.savedJobs.title')}</h2>
        <Link to="/saved-jobs" className="dashboard-text-link">{t('dashboard.view_all')} <span aria-hidden="true">→</span></Link>
      </div>
      <ul className="dashboard-saved-list">
        {items.map(({ jobs: job }) => (
          <li key={job.id}>
            <Link to={`/job-board/${job.id}`}>
              <strong>{job.title}</strong>
              <span>{job.companies?.name}</span>
              {job.city && <span>{job.city}</span>}
            </Link>
            <button
              type="button"
              className="dashboard-saved-list__remove"
              aria-label={t('dashboard.savedJobs.remove', 'Remove from saved')}
              onClick={(event) => onUnsave(event, job.id)}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8" /></svg>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}