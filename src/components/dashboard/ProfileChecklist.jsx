import { Link } from 'react-router-dom'
import DashboardIcon from './DashboardIcon'
import { useTranslation } from 'react-i18next'

const SECTION_MAP = {
  experience: 'experience',
  skills: 'skills',
  pdf: 'pdf',
  personal: 'personal',
}

export default function ProfileChecklist({ profile }) {
  const { t } = useTranslation()
  const steps = [
    { label: t('dashboard.checklist.experience'), section: 'experience', complete: Boolean(profile?.work_experience?.length) || (Array.isArray(profile?.work_experience) && profile.work_experience.length === 0) },
    { label: t('dashboard.checklist.skills'), section: 'skills', complete: Boolean(profile?.skills?.length) },
    { label: t('dashboard.checklist.cv'), section: 'pdf', complete: Boolean(profile?.cv_url) },
    { label: t('dashboard.checklist.photo'), section: 'personal', complete: Boolean(profile?.avatar_url) },
  ]
  const completed = steps.filter(step => step.complete).length
  const progress = Math.round((completed / steps.length) * 100)
  const tone = progress < 50 ? 'amber' : progress < 100 ? 'emerald' : 'green'

  return (
    <section className="dashboard-panel dashboard-profile-checklist" aria-labelledby="profile-checklist-title">
      <div className="dashboard-panel__header">
        <h2 id="profile-checklist-title">{t('dashboard.checklist.title')}</h2>
      </div>
      <div className="dashboard-profile-progress">
        <div className="dashboard-profile-progress__copy">
          <span>{t('dashboard.checklist.profile_completed')}</span>
          <strong className={`dashboard-profile-progress__value dashboard-profile-progress__value--${tone}`}>
            {progress}%{progress === 100 && <DashboardIcon name="check" size={16} />}
          </strong>
        </div>
        <div className="dashboard-progress-track" role="progressbar" aria-label="Profil completat" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
          <span className={`dashboard-progress-track__fill dashboard-progress-track__fill--${tone}`} style={{ width: `${progress}%` }} />
        </div>
      </div>

      <ul className="dashboard-checklist">
        {steps.map(step => (
          <li key={step.label}>
            <Link to={`/profile#${step.section}`} className={`dashboard-checklist__item ${step.complete ? 'dashboard-checklist__item--complete' : ''}`}>
              <span className="dashboard-checklist__state">
                {step.complete ? <DashboardIcon name="check" size={15} /> : <span aria-hidden="true" />}
              </span>
              <span>{step.label}</span>
              <DashboardIcon name="arrow" size={16} className="dashboard-checklist__arrow" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
