import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export default function SavedJobsPanel({ items, loading }) {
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
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}