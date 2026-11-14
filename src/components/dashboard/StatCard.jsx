import { Link } from 'react-router-dom'
import DashboardIcon from './DashboardIcon'

export default function StatCard({ label, value, icon, tone = 'green', loading = false, trend, actionLabel, actionTo }) {
  if (loading) {
    return (
      <article className="dashboard-stat-card dashboard-stat-card--skeleton" aria-hidden="true">
        <span className="dashboard-skeleton dashboard-skeleton--icon" />
        <span className="dashboard-skeleton dashboard-skeleton--number" />
        <span className="dashboard-skeleton dashboard-skeleton--label" />
      </article>
    )
  }

  const hasValue = Number(value) > 0
  return (
    <article className={`dashboard-stat-card dashboard-stat-card--${tone}`}>
      <span className="dashboard-stat-card__icon"><DashboardIcon name={icon} size={19} /></span>
      <div className="dashboard-stat-card__body">
        <div className="dashboard-stat-card__main">
          <strong className={`dashboard-stat-card__value ${!hasValue ? 'dashboard-stat-card__value--zero' : ''}`}>{value}</strong>
          <span className="dashboard-stat-card__label">{label}</span>
          {hasValue && trend && <span className="dashboard-stat-card__trend">{trend}</span>}
        </div>
        {actionLabel && actionTo && (
          <Link to={actionTo} className="dashboard-stat-card__action">
            {actionLabel} <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
    </article>
  )
}
