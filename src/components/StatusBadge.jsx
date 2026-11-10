const STATUS_LABELS = {
  pending:   'În verificare',
  verified:  'Verificată',
  rejected:  'Respinsă',
  suspended: 'Suspendată',
}

export default function StatusBadge({ status }) {
  const label = STATUS_LABELS[status] || status

  return (
    <span className={`status-badge status-badge--${status}`}>
      <span className="status-badge__dot" />
      {label}
    </span>
  )
}
