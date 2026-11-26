import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import FavoriteStar from '../FavoriteStar'
import DashboardIcon from './DashboardIcon'

const LEVEL_KEYS = {
  'fara experienta': 'dashboard.jobCard.level_no_experience',
  entry: 'dashboard.jobCard.level_entry',
  mid: 'dashboard.jobCard.level_mid',
  senior: 'dashboard.jobCard.level_senior',
  executiv: 'dashboard.jobCard.level_executive',
}

const JOB_TYPE_KEYS = {
  'full-time': 'dashboard.jobCard.type_full_time',
  'part-time': 'dashboard.jobCard.type_part_time',
  contract: 'dashboard.jobCard.type_contract',
  internship: 'dashboard.jobCard.type_internship',
}

function initials(name = '') {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'Z'
}

function formatSalary(min, max, locale, t) {
  const format = value => Number(value).toLocaleString(locale)
  if (min && max) return t('dashboard.jobCard.salary_range', { min: format(min), max: format(max) })
  if (min) return t('dashboard.jobCard.salary_from', { min: format(min) })
  if (max) return t('dashboard.jobCard.salary_to', { max: format(max) })
  return null
}

export default function JobCard({ job, viewed = false, saved = false, onToggleSave }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage?.startsWith('en') ? 'en-US' : 'ro-RO'
  const company = job.companies?.name || t('dashboard.recentApplications.company_fallback')
  const salary = formatSalary(job.salary_min, job.salary_max, locale, t)
  const isRemote = job.work_mode === 'remote' || job.is_remote
  const workMode = job.work_mode === 'hybrid'
    ? t('dashboard.jobCard.work_mode_hybrid')
    : isRemote
      ? t('dashboard.jobCard.work_mode_remote')
      : t('dashboard.jobCard.work_mode_onsite')
  const location = [job.city, job.country].filter(Boolean).join(', ') || (isRemote ? t('dashboard.jobCard.location_anywhere') : t('dashboard.jobCard.location_unspecified'))
  const level = LEVEL_KEYS[job.experience_level] ? t(LEVEL_KEYS[job.experience_level]) : (job.experience_level || t('dashboard.jobCard.level_unspecified'))
  const matchReason = job.matchReasons?.find((r) => r !== 'remote')
  const jobType = JOB_TYPE_KEYS[job.job_type] ? t(JOB_TYPE_KEYS[job.job_type]) : (job.job_type || t('dashboard.jobCard.type_unspecified'))

  return (
    <article className={`dashboard-job-card ${viewed ? 'dashboard-job-card--viewed' : ''}`}>
      <Link to={`/job-board/${job.id}`} className="dashboard-job-card__link" aria-label={`${job.title}, ${company}`}>
        <div className="dashboard-job-card__topline">
          <span className="dashboard-company-avatar dashboard-company-avatar--large">{initials(company)}</span>
        </div>
        <h3 className="dashboard-job-card__title">
          {job.title}
          {viewed && <span className="dashboard-job-card__viewed"><DashboardIcon name="eye" size={14} /> {t('dashboard.jobCard.viewed')}</span>}
        </h3>
        <p className="dashboard-job-card__company">{company}<span className="dashboard-job-card__type">{jobType}</span></p>
        <div className="dashboard-job-card__meta">
          <span className="dashboard-job-card__mode">{workMode}</span>
          <span>{location}</span>
          <span>{level}</span>
        </div>
        <div className="dashboard-job-card__footer">
          {salary
            ? <strong className="dashboard-job-card__salary">{salary}</strong>
            : <span className="dashboard-job-card__salary dashboard-job-card__salary--muted">{t('dashboard.jobCard.salary_unspecified')}</span>}
          {matchReason && <span className="dashboard-job-card__match">{t(`dashboard.match.${matchReason}`)}</span>}
        </div>
      </Link>
      <button
        type="button"
        className={`dashboard-job-card__save ${saved ? 'dashboard-job-card__save--active' : ''}`}
        onClick={event => onToggleSave(event, job.id)}
        aria-label={saved ? t('dashboard.jobCard.unsave_aria', { title: job.title }) : t('dashboard.jobCard.save_aria', { title: job.title })}
        aria-pressed={saved}
        title={saved ? t('dashboard.jobCard.unsave_title') : t('dashboard.jobCard.save_title')}
      >
        <FavoriteStar filled={saved} size={19} />
      </button>
    </article>
  )
}