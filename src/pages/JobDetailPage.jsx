import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { isDigitalProfileComplete } from '../lib/profileValidation'
import FavoriteStar from '../components/FavoriteStar'
import ApplyJobModal from '../components/ApplyJobModal'
import { useTranslation } from 'react-i18next'

export default function JobDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const { t, i18n } = useTranslation()

  const [job, setJob] = useState(null)
  const [loading, setLoading] = useState(true)
  const [applyModalOpen, setApplyModalOpen] = useState(false)

  const [hasApplied, setHasApplied] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [savingJob, setSavingJob] = useState(false)
  const [saveError, setSaveError] = useState('')

  const hasDigitalCv = isDigitalProfileComplete(profile)
  const isJobInactive = job && job.status !== 'activ'

  useEffect(() => {
    if (!job) return undefined
    const previousTitle = document.title
    const descriptionTag = document.querySelector('meta[name="description"]')
    const previousDescription = descriptionTag?.getAttribute('content')
    document.title = `${job.title} — ${job.companies?.name || 'zJob'}`
    if (descriptionTag) {
      descriptionTag.setAttribute(
        'content',
        (job.description || job.title).replace(/\s+/g, ' ').slice(0, 160)
      )
    }
    return () => {
      document.title = previousTitle
      if (descriptionTag && previousDescription !== null) {
        descriptionTag.setAttribute('content', previousDescription)
      }
    }
  }, [job])

  useEffect(() => {
    async function fetchJob() {
      const { data, error } = await supabase
        .from('jobs')
        .select('*, companies(*)')
        .eq('id', id)
        .single()

      if (!error && data) {
        setJob(data)
        if (profile?.role === 'candidat') {
          try {
            const viewedKey = `jobusor:viewed-jobs:${profile.id}`
            const viewedJobs = JSON.parse(localStorage.getItem(viewedKey) || '[]')
            if (!viewedJobs.includes(data.id)) {
              localStorage.setItem(viewedKey, JSON.stringify([...viewedJobs, data.id]))
            }
          } catch (storageError) {
            console.warn('Nu am putut salva istoricul joburilor vizualizate.', storageError)
          }
        }
      }
      setLoading(false)
    }

    async function checkApplication() {
      if (!profile || profile.role !== 'candidat') return

      const [appRes, savedRes] = await Promise.all([
        supabase
          .from('applications')
          .select('id')
          .eq('job_id', id)
          .eq('candidate_id', profile.id)
          .maybeSingle(),
        supabase
          .from('saved_jobs')
          .select('id')
          .eq('job_id', id)
          .eq('candidate_id', profile.id)
          .maybeSingle(),
      ])

      if (appRes.data) setHasApplied(true)
      if (savedRes.data) setIsSaved(true)
    }

    fetchJob()
    checkApplication()
  }, [id, profile])

  const handleSaveJob = async () => {
    if (!profile || profile.role !== 'candidat') return
    setSavingJob(true)
    setSaveError('')
    try {
      const { error } = isSaved
        ? await supabase
            .from('saved_jobs')
            .delete()
            .eq('job_id', id)
            .eq('candidate_id', profile.id)
        : await supabase
            .from('saved_jobs')
            .insert({ job_id: id, candidate_id: profile.id })

      if (error) {
        setSaveError(t('jobDetail.save_error'))
      } else {
        setIsSaved(!isSaved)
      }
    } catch (err) {
      console.error(err)
      setSaveError(t('jobDetail.save_error'))
    } finally {
      setSavingJob(false)
    }
  }

  const handleOpenApply = () => {
    if (isJobInactive || hasApplied) return
    if (!hasDigitalCv) {
      navigate('/profile', {
        state: {
          notice: t('profile.complete_to_apply', {
            defaultValue: 'Complete your profile before applying to jobs.',
          }),
        },
      })
      return
    }
    setApplyModalOpen(true)
  }

  const formatExperience = (exp) => {
    const map = {
      'fara experienta': t('jobBoard.no_experience'),
      entry: t('jobBoard.entry'),
      mid: t('jobBoard.mid'),
      senior: t('jobBoard.senior'),
      executiv: t('jobBoard.executive'),
    }
    return map[exp] || exp
  }

  if (loading) return <div className="dash-loading">{t('jobDetail.loading')}</div>
  if (!job) return <div className="dash-loading">{t('jobDetail.not_found')}</div>

  const experienceLabel = job.experience_level ? formatExperience(job.experience_level) : ''
  const postedLabel = job.created_at
    ? new Date(job.created_at).toLocaleDateString(i18n.resolvedLanguage === 'en' ? 'en-GB' : 'ro-RO')
    : ''

  return (
    <div className="dash-layout job-detail-layout">
      <main className="dash-main job-detail-page">
        <Link to="/job-board" className="job-detail__back">← {t('jobDetail.back')}</Link>

        <article className="job-detail__surface">
          <div className="job-detail__header">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <h1 className="job-detail__title">{job.title}</h1>
                {isJobInactive && (
                  <span className="saved-job-card__inactive-badge">
                    {t('savedJobs.inactive')}
                  </span>
                )}
              </div>
              <div className="job-detail__company">{job.companies?.name}</div>
            </div>

            {!user || !profile ? (
              <Link
                to="/auth"
                className="auth-btn auth-btn--primary"
                style={{ width: 'auto', padding: '10px 24px' }}
              >
                {t('jobDetail.sign_in_apply')}
              </Link>
            ) : profile.role === 'candidat' ? (
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  onClick={handleSaveJob}
                  disabled={savingJob}
                  className={`auth-btn auth-btn--secondary job-detail__favorite ${isSaved ? 'job-detail__favorite--saved' : ''}`}
                  title={isSaved ? t('jobDetail.remove_saved') : t('jobDetail.save_job')}
                  aria-label={isSaved ? t('jobDetail.remove_saved') : t('jobDetail.save_job')}
                  aria-pressed={isSaved}
                >
                  <FavoriteStar size={20} filled={isSaved} />
                </button>

                {hasApplied ? (
                  <>
                    <button
                      className="auth-btn"
                      disabled
                      style={{
                        width: 'auto',
                        padding: '10px 24px',
                        cursor: 'default',
                        background: '#059669',
                        color: '#fff',
                        border: '1px solid #059669',
                        opacity: 1,
                      }}
                    >
                      {t('jobDetail.already_applied', { defaultValue: 'Applied ✓' })}
                    </button>
                    <Link
                      to="/applications"
                      style={{ fontSize: '13.5px', fontWeight: 600, color: '#059669', textDecoration: 'none' }}
                    >
                      {t('jobDetail.view_application', { defaultValue: 'View application →' })}
                    </Link>
                  </>
                ) : isJobInactive ? (
                  <button
                    className="auth-btn auth-btn--secondary"
                    disabled
                    style={{ width: 'auto', padding: '10px 24px', cursor: 'not-allowed', opacity: 0.7 }}
                  >
                    {t('savedJobs.inactive')}
                  </button>
                ) : (
                  <button
                    onClick={handleOpenApply}
                    className="auth-btn auth-btn--primary"
                    style={{ width: 'auto', padding: '10px 24px' }}
                  >
                    {t('jobDetail.apply_now')}
                  </button>
                )}
              </div>
            ) : null}
          </div>

          {saveError && <p className="jb-filter-warning" role="alert">{saveError}</p>}

          <div className="job-detail__metadata">
            <div>
              <span className="job-detail__meta-label">{t('jobDetail.location')}</span>
              <span style={{ fontWeight: '500' }}>
                {[job.city, job.country].filter(Boolean).join(', ') ||
                  (job.work_mode === 'remote' || job.is_remote
                    ? t('jobBoard.anywhere')
                    : t('jobBoard.location_unspecified'))}
              </span>
            </div>
            <div>
              <span className="job-detail__meta-label">{t('jobDetail.work_mode')}</span>
              <span className="job-detail__work-mode">
                {job.work_mode === 'hybrid'
                  ? t('jobBoard.hybrid')
                  : job.work_mode === 'remote' || job.is_remote
                    ? t('jobBoard.remote')
                    : t('jobBoard.on_site')}
              </span>
            </div>
            <div>
              <span className="job-detail__meta-label">{t('jobDetail.job_type')}</span>
              <span style={{ fontWeight: '500' }}>{job.job_type}</span>
            </div>
            {experienceLabel && (
              <div>
                <span className="job-detail__meta-label">{t('jobDetail.experience')}</span>
                <span style={{ fontWeight: '500' }}>{experienceLabel}</span>
              </div>
            )}
            {(job.salary_min || job.salary_max) && (
              <div>
                <span className="job-detail__meta-label">{t('jobDetail.salary')}</span>
                <span style={{ fontWeight: '600', color: 'var(--c-accent)' }}>
                  {job.salary_min && job.salary_max
                    ? `${job.salary_min.toLocaleString()} – ${job.salary_max.toLocaleString()} RON/${t('jobDetail.month')}`
                    : job.salary_min
                      ? `${t('jobBoard.from')} ${job.salary_min.toLocaleString()} RON/${t('jobDetail.month')}`
                      : `${t('jobBoard.up_to')} ${job.salary_max.toLocaleString()} RON/${t('jobDetail.month')}`}
                </span>
              </div>
            )}
            {postedLabel && (
              <div>
                <span className="job-detail__meta-label">{t('jobDetail.posted')}</span>
                <span style={{ fontWeight: '500' }}>{postedLabel}</span>
              </div>
            )}
          </div>

          <div className="job-detail__sections">
            <section className="job-detail__section">
              <h2>{t('jobDetail.about')}</h2>
              <div>{job.description}</div>
            </section>
            {job.responsibilities?.trim() && (
              <section className="job-detail__section">
                <h2>{t('jobDetail.responsibilities')}</h2>
                <div>{job.responsibilities}</div>
              </section>
            )}
            {job.requirements?.trim() && (
              <section className="job-detail__section">
                <h2>{t('jobDetail.requirements')}</h2>
                <div>{job.requirements}</div>
              </section>
            )}
            {job.benefits?.trim() && (
              <section className="job-detail__section">
                <h2>{t('jobDetail.benefits')}</h2>
                <div>{job.benefits}</div>
              </section>
            )}
          </div>
        </article>
      </main>

      {applyModalOpen && (
        <ApplyJobModal
          job={job}
          profile={profile}
          onClose={() => setApplyModalOpen(false)}
          onSuccess={() => setHasApplied(true)}
        />
      )}
    </div>
  )
}
