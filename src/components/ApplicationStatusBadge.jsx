import { useTranslation } from 'react-i18next'
import './shared-ui.css'

export function getApplicationStatusMeta(applicationOrStatus, t, audience = 'candidate') {
  const isObject = applicationOrStatus && typeof applicationOrStatus === 'object'
  const rawStatus = isObject ? applicationOrStatus.status : applicationOrStatus
  const interviews = isObject ? applicationOrStatus.interviews : []
  const hasActiveInterview = (interviews || []).some(
    (interview) => interview.status === 'propus' || interview.status === 'acceptat'
  )

  if (rawStatus === 'expirata') {
    return {
      tone: 'expired',
      label: t('candidateApplications.status.expirata', { defaultValue: 'No response' }),
    }
  }
  if (rawStatus === 'respinsa') {
    return {
      tone: 'rejected',
      label: t('candidateApplications.status.respinsa', { defaultValue: 'Rejected' }),
    }
  }
  if (rawStatus === 'interviews' || rawStatus === 'interviu' || hasActiveInterview) {
    return {
      tone: 'interview',
      label: t('dashboard.recentApplications.status_interview', { defaultValue: 'Interview' }),
    }
  }
  if (rawStatus === 'acceptata') {
    return {
      tone: 'accepted',
      label: t('candidateApplications.status.acceptata', { defaultValue: 'Accepted' }),
    }
  }
  if (rawStatus === 'vizualizata') {
    return {
      tone: 'viewed',
      label: audience === 'employer'
        ? t('employerDashboard.app_status_vizualizata', { defaultValue: 'Viewed' })
        : t('candidateApplications.status.vizualizata', { defaultValue: 'Viewed by employer' }),
    }
  }
  return {
    tone: 'submitted',
    label: audience === 'employer'
      ? t('employerDashboard.app_status_noua', { defaultValue: 'New' })
      : t('candidateApplications.status.noua', { defaultValue: 'Submitted' }),
  }
}

export default function ApplicationStatusBadge({
  application,
  status,
  audience = 'candidate',
  className = '',
}) {
  const { t } = useTranslation()
  const meta = getApplicationStatusMeta(application || status, t, audience)
  const classes = ['ui-status-badge', `ui-status-badge--${meta.tone}`, className]
    .filter(Boolean)
    .join(' ')

  return (
    <span
      className={classes}
      data-status={application?.status || status}
      data-tone={meta.tone}
      data-audience={audience}
    >
      <span className="ui-status-badge__dot" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  )
}