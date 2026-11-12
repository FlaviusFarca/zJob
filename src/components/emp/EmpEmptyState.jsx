import { Link } from 'react-router-dom'
import DashboardIcon from '../dashboard/DashboardIcon'

export default function EmpEmptyState({
  title = 'Nu există încă informații',
  description,
  actionLabel,
  actionTo,
  icon = 'applications',
  tone = 'muted',
}) {
  const TONE_COLORS = {
    muted: { bg: '#f8fafc', border: '#e2e8f0', iconBg: '#f1f5f9', iconColor: '#64748b', title: '#172b3a', desc: '#64748b' },
    success: { bg: '#ecfdf5', border: '#a7f3d0', iconBg: '#d1fae5', iconColor: '#059669', title: '#065f46', desc: '#64748b' },
    warn: { bg: '#fffbeb', border: '#fde68a', iconBg: '#fef3c7', iconColor: '#d97706', title: '#92400e', desc: '#64748b' },
  }
  const style = TONE_COLORS[tone] || TONE_COLORS.muted

  return (
    <div className="emp-empty-state" style={{ background: style.bg, border: `1px solid ${style.border}` }}>
      <span className="emp-empty-state__icon" style={{ background: style.iconBg, color: style.iconColor }}>
        <DashboardIcon name={icon} size={22} />
      </span>
      <h3 className="emp-empty-state__title" style={{ color: style.title }}>{title}</h3>
      {description && <p className="emp-empty-state__desc" style={{ color: style.desc }}>{description}</p>}
      {actionLabel && actionTo && (
        <Link to={actionTo} className="emp-empty-state__action" style={{ background: 'var(--c-accent)', color: '#fff' }}>
          {actionLabel}
        </Link>
      )}
    </div>
  )
}
