import DashboardIcon from '../dashboard/DashboardIcon'

export default function EmpStatCard({ label, value, icon = 'briefcase', tone = 'blue', loading = false }) {
  const TONE_COLORS = {
    blue: { bg: '#dbeafe', color: '#1d4ed8' },
    green: { bg: '#dcfce7', color: '#15803d' },
    amber: { bg: '#fef3c7', color: '#d97706' },
    violet: { bg: '#fce7f3', color: '#be185d' },
    red: { bg: '#fee2e2', color: '#dc2626' },
  }
  const toneStyle = TONE_COLORS[tone] || TONE_COLORS.blue

  if (loading) {
    return (
      <article className="emp-stat-card emp-stat-card--skeleton">
        <span className="emp-stat-card__skeleton--icon" />
        <span className="emp-stat-card__skeleton--number" />
        <span className="emp-stat-card__skeleton--label" />
      </article>
    )
  }

  return (
    <article className="emp-stat-card">
      <span className="emp-stat-card__icon" style={{ background: toneStyle.bg, color: toneStyle.color }}>
        <DashboardIcon name={icon} size={18} />
      </span>
      <strong className="emp-stat-card__value">{value}</strong>
      <span className="emp-stat-card__label">{label}</span>
    </article>
  )
}
