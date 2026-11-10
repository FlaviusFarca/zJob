import { Link } from 'react-router-dom'
import DashboardIcon from './DashboardIcon'

export default function EmptyState({
  title = 'Nu există încă informații',
  description,
  actionLabel,
  actionTo = '/jobs',
  icon = 'applications',
}) {
  return (
    <div className="dashboard-empty-state">
      <span className="dashboard-empty-state__icon"><DashboardIcon name={icon} size={22} /></span>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {actionLabel && <Link to={actionTo} className="dashboard-empty-state__action">{actionLabel}</Link>}
    </div>
  )
}
