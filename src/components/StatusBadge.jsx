const STATUS_LABELS = {
  pending:   'În verificare',
  verified:  'Verificată',
  rejected:  'Respinsă',
  suspended: 'Suspendată',
}

export default function StatusBadge({ status, label }) {
  const displayLabel = label !== undefined ? label : (STATUS_LABELS[status] || status)

  return (
    <span className={`status-badge status-badge--${status}`}>
      <span className="status-badge__dot" />
      {displayLabel}
    </span>
  )
}
