import { Link } from 'react-router-dom'
import DashboardIcon from './DashboardIcon'
import EmptyState from './EmptyState'

function initials(name = '') {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '—'
}

function applicationStatus(application) {
  if (application.status === 'respinsa') return { label: 'Respinsă', tone: 'rejected' }
  const hasInterview = (application.interviews || []).some(interview => interview.status !== 'respins')
  if (hasInterview) return { label: 'Interviu', tone: 'interview' }
  if (application.status === 'acceptata') return { label: 'Ofertă', tone: 'offer' }
  if (application.status === 'vizualizata') return { label: 'Vizualizată', tone: 'viewed' }
  return { label: 'Trimisă', tone: 'sent' }
}

export default function RecentApplications({ applications = [], loading, error, onRetry }) {
  return (
    <section className="dashboard-panel dashboard-applications" aria-labelledby="recent-applications-title">
      <div className="dashboard-panel__header">
        <h2 id="recent-applications-title">Aplicații recente</h2>
        <Link to="/applications" className="dashboard-text-link">Vezi toate <span aria-hidden="true">→</span></Link>
      </div>

      {error ? (
        <div className="dashboard-inline-error" role="alert">
          <span>Nu am putut încărca aplicațiile.</span>
          <button type="button" onClick={onRetry}>Reîncearcă</button>
        </div>
      ) : loading ? (
        <div className="dashboard-applications__skeleton" aria-label="Se încarcă aplicațiile">
          {[0, 1, 2].map(row => <div key={row} className="dashboard-skeleton-row"><span /><span /><span /><span /></div>)}
        </div>
      ) : applications.length === 0 ? (
        <EmptyState
          title="Nu ai trimis nicio aplicație încă"
          description="Începe prin a explora joburile potrivite pentru tine."
          actionLabel="Explorează joburile"
          icon="applications"
        />
      ) : (
        <div className="dashboard-table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr><th scope="col">Companie</th><th scope="col">Rol</th><th scope="col">Status</th><th scope="col">Dată</th></tr>
            </thead>
            <tbody>
              {applications.map(application => {
                const job = application.jobs
                if (!job) return null
                const company = job.companies?.name || 'Companie'
                const status = applicationStatus(application)
                return (
                  <tr key={application.id}>
                    <td data-label="Companie">
                      <div className="dashboard-company-cell">
                        <span className="dashboard-company-avatar">{initials(company)}</span>
                        <span>{company}</span>
                      </div>
                    </td>
                    <td data-label="Rol"><Link className="dashboard-role-link" to={`/jobs/${job.id}`}>{job.title}</Link></td>
                    <td data-label="Status"><span className={`dashboard-status dashboard-status--${status.tone}`}>{status.label}</span></td>
                    <td data-label="Dată" className="dashboard-date-cell">{new Date(application.created_at).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' })}</td>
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
