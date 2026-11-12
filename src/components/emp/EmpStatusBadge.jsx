import StatusBadge from '../StatusBadge'

const STATUS_MAP = {
  activ: 'verified',
  inchis: 'suspended',
  suspendat: 'suspended',
  pending: 'pending',
  verified: 'verified',
  rejected: 'rejected',
  noua: 'pending',
  vizualizata: 'verified',
  acceptata: 'verified',
  respinsa: 'rejected',
}

export default function EmpStatusBadge({ status, label, size = 'md' }) {
  const badgeStatus = STATUS_MAP[status] || status
  return (
    <StatusBadge status={badgeStatus} label={label !== undefined ? label : undefined}>
    </StatusBadge>
  )
}
