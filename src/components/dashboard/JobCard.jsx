import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import FavoriteStar from '../FavoriteStar'
import DashboardIcon from './DashboardIcon'
import CompanyAvatar from '../CompanyAvatar'
import {
  formatExperienceLevel,
  formatJobLocation,
  formatJobSalary,
  formatJobType,
  formatWorkMode,
  getLocaleTag,
} from '../../lib/jobFormatting'

export default function JobCard({ job, viewed = false, saved = false, onToggleSave }) {
  const { t, i18n } = useTranslation()
  const locale = getLocaleTag(i18n)
  const company = job.companies?.name || t('dashboard.recentApplications.company_fallback')
  const salary = formatJobSalary(job, locale, t)
  const { label: workMode } = formatWorkMode(job, t)
  const location = formatJobLocation(job, t)
  const level = formatExperienceLevel(job.experience_level, t) || t('dashboard.jobCard.level_unspecified')
  const matchReason = job.matchReasons?.find((r) => r !== 'remote')
  const jobType = formatJobType(job.job_type, t) || t('dashboard.jobCard.type_unspecified')

  return (
    <article className={`dashboard-job-card ${viewed ? 'dashboard-job-card--viewed' : ''}`}>
      <Link to={`/job-board/${job.id}`} className="dashboard-job-card__link" aria-label={`${job.title}, ${company}`}>
        <div className="dashboard-job-card__topline">
          <CompanyAvatar
            name={company}
            logoUrl={job.companies?.logo_url}
            size="md"
          />
          {viewed && (
            <span className="dashboard-job-card__viewed">
              <DashboardIcon name="eye" size={13} />
              <span>{t('dashboard.jobCard.viewed')}</span>
            </span>
          )}
        </div>
        <h3 className="dashboard-job-card__title">{job.title}</h3>
        <p className="dashboard-job-card__company">
          {company}
          <span className="dashboard-job-card__dot" aria-hidden="true">·</span>
          <span className="dashboard-job-card__type">{jobType}</span>
        </p>
        <div className="dashboard-job-card__meta">
          <span>{workMode}</span>
          <span>{location}</span>
          <span>{level}</span>
        </div>
        <div className="dashboard-job-card__footer">
          {salary ? (
            <strong className="dashboard-job-card__salary">{salary}</strong>
          ) : (
            <span className="dashboard-job-card__salary dashboard-job-card__salary--muted">
              {t('dashboard.jobCard.salary_unspecified')}
            </span>
          )}
          {matchReason && (
            <span className="dashboard-job-card__match">{t(`dashboard.match.${matchReason}`)}</span>
          )}
        </div>
      </Link>
      <button
        type="button"
        className={`dashboard-job-card__save ${saved ? 'dashboard-job-card__save--active' : ''}`}
        onClick={(event) => onToggleSave(event, job.id)}
        aria-label={saved ? t('dashboard.jobCard.unsave_aria', { title: job.title }) : t('dashboard.jobCard.save_aria', { title: job.title })}
        aria-pressed={saved}
        title={saved ? t('dashboard.jobCard.unsave_title') : t('dashboard.jobCard.save_title')}
      >
        <FavoriteStar filled={saved} size={18} />
      </button>
    </article>
  )
}
