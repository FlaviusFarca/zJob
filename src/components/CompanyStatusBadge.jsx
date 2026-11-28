import { useTranslation } from 'react-i18next'
import './shared-ui.css'

export function getCompanyStatusMeta(status, t) {
  if (status === 'verified' || status === 'approved') {
    return {
      tone: 'accepted',
      label: t('companies.status_verified', { defaultValue: 'Verified' }),
    }
  }
  if (status === 'rejected') {
    return {
      tone: 'rejected',
      label: t('companies.status_rejected', { defaultValue: 'Rejected' }),
    }
  }
  return {
    tone: 'interview',
    label: t('companies.status_pending', { defaultValue: 'Pending' }),
  }
}

export default function CompanyStatusBadge({ status, className = '' }) {
  const { t } = useTranslation()
  const meta = getCompanyStatusMeta(status, t)
  const classes = ['ui-status-badge', `ui-status-badge--${meta.tone}`, className]
    .filter(Boolean)
    .join(' ')

  return (
    <span className={classes} data-status={status} data-tone={meta.tone}>
      <span className="ui-status-badge__dot" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  )
}
