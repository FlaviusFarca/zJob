import { Link } from 'react-router-dom'
import DashboardIcon from './DashboardIcon'

export default function StatCard({ label, meta, value, icon, loading = false, actionTo }) {
  if (loading) {
    return (
      <article className="dashboard-stat-card dashboard-stat-card--skeleton" aria-hidden="true">
        <span className="dashboard-skeleton dashboard-skeleton--number" />
        <span className="dashboard-skeleton dashboard-skeleton--label" />
      </article>
    )
  }

  const Root = actionTo ? Link : 'article'
  return (
    <Root className="dashboard-stat-card" {...(actionTo ? { to: actionTo } : {})}>
      <div className="dashboard-stat-card__left">
        {icon && (
          <span className="dashboard-stat-card__icon-box" aria-hidden="true">
            <DashboardIcon name={icon} size={17} />
          </span>
        )}
        <div className="dashboard-stat-card__body">
          <strong className={`dashboard-stat-card__value ${Number(value) > 0 ? '' : 'dashboard-stat-card__value--zero'}`}>
            {value}
          </strong>
          <span className="dashboard-stat-card__label">
            {label}
            {meta && <span className="dashboard-stat-card__meta"> · {meta}</span>}
          </span>
        </div>
      </div>
      {actionTo && (
        <span className="dashboard-stat-card__arrow" aria-hidden="true">
          →
        </span>
      )}
    </Root>
  )
}
