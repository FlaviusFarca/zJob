import { Link } from 'react-router-dom'
import DashboardIcon from './DashboardIcon'
import { useTranslation } from 'react-i18next'
import { calculateProfileCompleteness } from '../../lib/profileHelpers'

export default function ProfileChecklist({ profile }) {
  const { t } = useTranslation()

  const { score: progress, missingSteps } = calculateProfileCompleteness(
    {
      firstName: profile?.first_name || '',
      lastName: profile?.last_name || '',
      city: profile?.city || '',
      availability: profile?.availability || '',
      aboutMe: profile?.about_me || '',
      workExperience: profile?.work_experience || [],
      noExperience:
        profile?.experience_level === 'fara experienta' &&
        (!profile?.work_experience || profile.work_experience.length === 0),
      education: profile?.education || [],
      skills: profile?.skills || [],
      languages: profile?.languages || [],
      certifications: profile?.certifications || [],
      projects: profile?.projects || [],
      linkedinUrl: profile?.linkedin_url || '',
      githubUrl: profile?.github_url || '',
      portfolioUrl: profile?.portfolio_url || '',
    },
    t
  )

  const tone = progress < 50 ? 'amber' : progress < 100 ? 'emerald' : 'green'
  const steps = missingSteps.slice(0, 4)

  if (progress >= 80 && steps.length > 0) {
    const next = steps[0]
    return (
      <section className="dashboard-panel dashboard-profile-checklist dashboard-profile-checklist--compact" aria-labelledby="profile-checklist-title">
        <div className="dashboard-profile-compact__row">
          <h2 id="profile-checklist-title">{t('dashboard.checklist.title')}</h2>
          <strong className={`dashboard-profile-progress__value dashboard-profile-progress__value--${tone}`}>{progress}%</strong>
        </div>
        <div
          className="dashboard-progress-track"
          role="progressbar"
          aria-label={t('dashboard.checklist.profile_completed')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <span className={`dashboard-progress-track__fill dashboard-progress-track__fill--${tone}`} style={{ width: `${progress}%` }} />
        </div>
        <Link to={`/profile#${next.section}`} className="dashboard-profile-compact__cta">
          <span>{next.label}</span>
          <span aria-hidden="true">→</span>
        </Link>
      </section>
    )
  }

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
        <div
          className="dashboard-progress-track"
          role="progressbar"
          aria-label={t('dashboard.checklist.profile_completed')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <span className={`dashboard-progress-track__fill dashboard-progress-track__fill--${tone}`} style={{ width: `${progress}%` }} />
        </div>
      </div>

      {steps.length > 0 ? (
        <>
        <p className="dashboard-checklist__benefit">{t('dashboard.checklist.benefit')}</p>
        <ul className="dashboard-checklist">
          {steps.map((step) => (
            <li key={step.key}>
              <Link to={`/profile#${step.section}`} className="dashboard-checklist__item">
                <span className="dashboard-checklist__state">
                  <span aria-hidden="true" />
                </span>
                <span>{step.label}</span>
                <DashboardIcon name="arrow" size={16} className="dashboard-checklist__arrow" />
              </Link>
            </li>
          ))}
        </ul>
        </>
      ) : (
        <p className="dashboard-checklist__done">{t('profile.score_complete')}</p>
      )}
    </section>
  )
}