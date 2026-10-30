import { Link } from 'react-router-dom'
import JobCard from './JobCard'
import EmptyState from './EmptyState'

export default function RecommendedJobs({ jobs = [], viewedJobs, savedJobs, onToggleSave, loading, error, onRetry }) {
  return (
    <section className="dashboard-panel dashboard-recommended" aria-labelledby="recommended-jobs-title">
      <div className="dashboard-panel__header">
        <h2 id="recommended-jobs-title">Joburi recomandate</h2>
        <Link to="/jobs" className="dashboard-text-link">Vezi toate <span aria-hidden="true">→</span></Link>
      </div>
      {error ? (
        <div className="dashboard-inline-error" role="alert">
          <span>Nu am putut încărca recomandările.</span>
          <button type="button" onClick={onRetry}>Reîncearcă</button>
        </div>
      ) : loading ? (
        <div className="dashboard-recommended__grid" aria-label="Se încarcă joburile recomandate">
          {[0, 1, 2].map(item => <div key={item} className="dashboard-job-skeleton"><span /><span /><span /><span /></div>)}
        </div>
      ) : jobs.length === 0 ? (
        <EmptyState
          title="Nu avem recomandări momentan"
          description="Completează-ți profilul sau explorează toate ofertele disponibile."
          actionLabel="Explorează joburile"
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
