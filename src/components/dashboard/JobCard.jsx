import { Link } from 'react-router-dom'
import FavoriteStar from '../FavoriteStar'
import DashboardIcon from './DashboardIcon'

const LEVELS = {
  'fara experienta': 'Fără experiență',
  entry: 'Entry-level',
  mid: 'Mid-level',
  senior: 'Senior',
  executiv: 'Executiv',
}
const JOB_TYPES = {
  'full-time': 'Full-time',
  'part-time': 'Part-time',
  contract: 'Contract',
  internship: 'Internship',
}

function initials(name = '') {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'Z'
}

function formatSalary(min, max) {
  const format = value => Number(value).toLocaleString('ro-RO')
  if (min && max) return `${format(min)} – ${format(max)} RON`
  if (min) return `De la ${format(min)} RON`
  if (max) return `Până la ${format(max)} RON`
  return null
}

export default function JobCard({ job, viewed = false, saved = false, onToggleSave }) {
  const company = job.companies?.name || 'Companie'
  const salary = formatSalary(job.salary_min, job.salary_max)

  return (
    <article className="dashboard-job-card">
      <Link to={`/jobs/${job.id}`} className="dashboard-job-card__link" aria-label={`${job.title}, ${company}`}>
        <div className="dashboard-job-card__topline">
          <span className="dashboard-company-avatar dashboard-company-avatar--large">{initials(company)}</span>
          <span className="dashboard-job-card__match">Potrivire pe nivel</span>
        </div>
        <h3 className="dashboard-job-card__title">
          {job.title}
          {viewed && <span className="dashboard-job-card__viewed"><DashboardIcon name="eye" size={14} /> Văzut</span>}
        </h3>
        <p className="dashboard-job-card__company">{company}</p>
        <div className="dashboard-job-card__meta">
          <span className="dashboard-job-card__mode">{job.work_mode === 'hybrid' ? 'Hybrid' : job.work_mode === 'remote' || job.is_remote ? 'Remote' : 'On-site'}</span>
          <span>{[job.city, job.country].filter(Boolean).join(', ') || (job.work_mode === 'remote' || job.is_remote ? 'Oriunde' : 'Locație nespecificată')}</span>
          <span>{LEVELS[job.experience_level] || job.experience_level || 'Nivel nespecificat'}</span>
          <span>{JOB_TYPES[job.job_type] || job.job_type || 'Tip nespecificat'}</span>
        </div>
        {salary && <strong className="dashboard-job-card__salary">{salary}</strong>}
      </Link>
      <button
        type="button"
        className={`dashboard-job-card__save ${saved ? 'dashboard-job-card__save--active' : ''}`}
        onClick={event => onToggleSave(event, job.id)}
        aria-label={saved ? `Elimină ${job.title} din joburile salvate` : `Salvează ${job.title}`}
        aria-pressed={saved}
        title={saved ? 'Elimină din joburile salvate' : 'Salvează jobul'}
      >
        <FavoriteStar filled={saved} size={19} />
      </button>
    </article>
  )
}
