import { Link } from 'react-router-dom'

export default function StatCard({ label, value, loading = false, actionTo }) {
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
      <div className="dashboard-stat-card__top">
        <strong className={`dashboard-stat-card__value ${Number(value) > 0 ? '' : 'dashboard-stat-card__value--zero'}`}>
          {value}
        </strong>
        {actionTo && (
          <span className="dashboard-stat-card__arrow" aria-hidden="true">
            →
          </span>
        )}
      </div>
      <span className="dashboard-stat-card__label">{label}</span>
    </Root>
  )
}
