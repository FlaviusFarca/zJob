import { useTranslation } from 'react-i18next'
import './shared-ui.css'
import {
  formatExperienceLevel,
  formatJobLocation,
  formatJobType,
  formatWorkMode,
} from '../lib/jobFormatting'

export default function JobMetaChips({
  job,
  showExperience = true,
  showType = true,
  compact = false,
  className = '',
}) {
  const { t } = useTranslation()
  if (!job) return null

  const { label: workModeLabel } = formatWorkMode(job, t)
  const locationLabel = formatJobLocation(job, t)
  const experienceLabel = showExperience ? formatExperienceLevel(job.experience_level, t) : ''
  const jobTypeLabel = showType ? formatJobType(job.job_type, t) : ''

  const classes = ['ui-job-chips', compact ? 'ui-job-chips--compact' : '', className]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={classes}>
      <span className="ui-job-chip">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="3" width="20" height="14" rx="2" />
          <path d="M8 21h8" />
          <path d="M12 17v4" />
        </svg>
        <span>{workModeLabel}</span>
      </span>

      <span className="ui-job-chip">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
        <span>{locationLabel}</span>
      </span>

      {experienceLabel && (
        <span className="ui-job-chip">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="2" y="7" width="20" height="14" rx="2" />
            <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
          </svg>
          <span>{experienceLabel}</span>
        </span>
      )}

      {jobTypeLabel && (
        <span className="ui-job-chip">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          <span>{jobTypeLabel}</span>
        </span>
      )}
    </div>
  )
}
