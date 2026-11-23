import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import JobCard from './JobCard'
import EmptyState from './EmptyState'

export default function RecommendedJobs({ jobs = [], viewedJobs, savedJobs, onToggleSave, loading, error, onRetry, jobsLink = '/job-board' }) {
  const { t } = useTranslation()

  return (
    <section className="dashboard-panel dashboard-recommended" aria-labelledby="recommended-jobs-title">
      <div className="dashboard-panel__header">
        <h2 id="recommended-jobs-title">{t('dashboard.recommendedJobs.title')}</h2>
        <Link to={jobsLink} className="dashboard-text-link">{t('dashboard.view_all')} <span aria-hidden="true">→</span></Link>
      </div>
      {error ? (
        <div className="dashboard-inline-error" role="alert">
          <span>{t('dashboard.recommendedJobs.load_error')}</span>
          <button type="button" onClick={onRetry}>{t('dashboard.stats.retry')}</button>
        </div>
      ) : loading ? (
        <div className="dashboard-recommended__grid" aria-label={t('dashboard.recommendedJobs.loading')}>
          {[0, 1, 2].map(item => <div key={item} className="dashboard-job-skeleton"><span /><span /><span /><span /></div>)}
        </div>
      ) : jobs.length === 0 ? (
        <EmptyState
          title={t('dashboard.recommendedJobs.empty_title')}
          description={t('dashboard.recommendedJobs.empty_desc')}
          actionLabel={t('dashboard.recommendedJobs.empty_action')}
          actionTo={jobsLink}
          icon="briefcase"
        />
      ) : (
        <div className="dashboard-recommended__grid">
          {jobs.map(job => (
            <JobCard
              key={job.id}
              job={job}
              viewed={viewedJobs.has(job.id)}
              saved={savedJobs.has(job.id)}
              onToggleSave={onToggleSave}
            />
          ))}
        </div>
      )}
    </section>
  )
}
