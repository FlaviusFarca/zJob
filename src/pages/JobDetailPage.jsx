import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { isDigitalProfileComplete } from '../lib/profileValidation'
import FavoriteStar from '../components/FavoriteStar'
import { useTranslation } from 'react-i18next'

export default function JobDetailPage() {
  const { id } = useParams()
  const { user, profile } = useAuth()
  const { t, i18n } = useTranslation()

  const [job, setJob] = useState(null)
  const [loading, setLoading] = useState(true)

  const [applyModalOpen, setApplyModalOpen] = useState(false)
  const [coverLetter, setCoverLetter] = useState('')
  const [applying, setApplying] = useState(false)
  const [applyError, setApplyError] = useState('')
  const [showCoverLetter, setShowCoverLetter] = useState(false)

  const [hasApplied, setHasApplied] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [savingJob, setSavingJob] = useState(false)
  const [saveError, setSaveError] = useState('')

  const hasDigitalCv = isDigitalProfileComplete(profile)
  const isJobInactive = job && job.status !== 'activ'

  const templates = [
    {
      id: '',
      label: t('jobDetail.template_custom', { defaultValue: 'Scrie propriul mesaj (Fără șablon)' }),
      text: '',
    },
    {
      id: 'standard',
      label: t('jobDetail.template_standard', { defaultValue: 'Șablon Standard' }),
      text: t('jobDetail.template_standard_text', {
        defaultValue:
          'Bună ziua,\n\nVă scriu pentru a-mi exprima interesul pentru poziția disponibilă în cadrul companiei dumneavoastră. Profilul meu digital conține toate detaliile privind experiența și competențele mele.\n\nAștept cu interes un răspuns din partea dumneavoastră.\n\nCu stimă,',
      }),
    },
    {
      id: 'scurt',
      label: t('jobDetail.template_short', { defaultValue: 'Scurt și la obiect' }),
      text: t('jobDetail.template_short_text', {
        defaultValue:
          'Bună ziua,\n\nDoresc să aplic pentru acest rol deoarece consider că experiența mea se pliază pe cerințele dumneavoastră. Vă invit să consultați profilul meu digital.\n\nMulțumesc,',
      }),
    },
    {
      id: 'creativ',
      label: t('jobDetail.template_enthusiastic', { defaultValue: 'Entuziast' }),
      text: t('jobDetail.template_enthusiastic_text', {
        defaultValue:
          'Salutare echipei!\n\nUrmăresc activitatea companiei de ceva timp și aș fi extrem de încântat să mă alătur vouă pe această poziție. Sunt motivat și gata să aduc un impact pozitiv. Sper să ne cunoaștem curând la un interviu!\n\nToate cele bune,',
      }),
    },
  ]

  useEffect(() => {
    if (!job) return undefined
    const previousTitle = document.title
    const descriptionTag = document.querySelector('meta[name="description"]')
    const previousDescription = descriptionTag?.getAttribute('content')
    document.title = `${job.title} — ${job.companies?.name || 'zJob'}`
    if (descriptionTag) {
      descriptionTag.setAttribute('content', (job.description || job.title).replace(/\s+/g, ' ').slice(0, 160))
    }
    return () => {
      document.title = previousTitle
      if (descriptionTag && previousDescription !== null) {
        descriptionTag.setAttribute('content', previousDescription)
      }
    }
  }, [job])

  useEffect(() => {
    if (!applyModalOpen) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setApplyModalOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [applyModalOpen])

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

  const handleApply = async (e) => {
    e.preventDefault()
    if (!hasDigitalCv || isJobInactive) return

    setApplyError('')
    setApplying(true)

    try {
      const { error } = await supabase
        .from('applications')
        .insert({
          job_id: id,
          candidate_id: profile.id,
          cover_letter: coverLetter.trim(),
          cv_type: 'digital',
          status: 'noua',
        })

      if (error) throw error

      setHasApplied(true)
      setApplyModalOpen(false)
    } catch (err) {
      setApplyError(
        err.message ||
          t('jobDetail.apply_error', {
            defaultValue: 'Eroare la trimiterea aplicației. Ai mai aplicat cumva la acest job?',
          })
      )
    } finally {
      setApplying(false)
    }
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
              <div className="job-detail__company">
                {job.companies?.name}
              </div>
            </div>

            {(!user || !profile) ? (
              <Link to="/auth" className="auth-btn auth-btn--primary" style={{ width: 'auto', padding: '10px 24px' }}>
                {t('jobDetail.sign_in_apply')}
              </Link>
            ) : profile.role === 'candidat' ? (
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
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
                  <button className="auth-btn auth-btn--secondary" disabled style={{ width: 'auto', padding: '10px 24px', cursor: 'not-allowed', opacity: 0.7 }}>
                    {t('jobDetail.already_applied')}
                  </button>
                ) : isJobInactive ? (
                  <button className="auth-btn auth-btn--secondary" disabled style={{ width: 'auto', padding: '10px 24px', cursor: 'not-allowed', opacity: 0.7 }}>
                    {t('savedJobs.inactive')}
                  </button>
                ) : (
                  <button onClick={() => setApplyModalOpen(true)} className="auth-btn auth-btn--primary" style={{ width: 'auto', padding: '10px 24px' }}>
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
                  (job.work_mode === 'remote' || job.is_remote ? t('jobBoard.anywhere') : t('jobBoard.location_unspecified'))}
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
            <div>
              <span className="job-detail__meta-label">{t('jobDetail.experience')}</span>
              <span style={{ fontWeight: '500' }}>{formatExperience(job.experience_level)}</span>
            </div>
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
            <div>
              <span className="job-detail__meta-label">{t('jobDetail.posted')}</span>
              <span style={{ fontWeight: '500' }}>
                {new Date(job.created_at).toLocaleDateString(i18n.resolvedLanguage === 'en' ? 'en-GB' : 'ro-RO')}
              </span>
            </div>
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

      {/* Apply Modal */}
      {applyModalOpen && (
        <div
          className="job-apply-modal__backdrop"
          onClick={() => setApplyModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="apply-modal-title"
        >
          <div className="job-apply-modal" onClick={(e) => e.stopPropagation()}>
            <h2 id="apply-modal-title" style={{ margin: '0 0 16px' }}>
              {t('jobDetail.apply_modal_title', { title: job.title, defaultValue: `Aplică pentru ${job.title}` })}
            </h2>
            {applyError && <div className="auth-alert auth-alert--error">{applyError}</div>}

            {!hasDigitalCv ? (
              <div style={{ marginBottom: '8px' }}>
                <div className="auth-alert auth-alert--warn">
                  <strong>{t('jobDetail.attention', { defaultValue: 'Atenție!' })}</strong>{' '}
                  {t('jobDetail.incomplete_profile_notice', {
                    defaultValue:
                      'Pentru a aplica la joburi este necesar să îți completezi profilul digital (secțiunea „Despre mine” cu cel puțin 20 de caractere, o abilitate sau o experiență profesională).',
                  })}
                </div>
                <div style={{ display: 'flex', gap: '12px', marginTop: '18px' }}>
                  <button
                    type="button"
                    onClick={() => setApplyModalOpen(false)}
                    className="auth-btn auth-btn--secondary"
                    style={{ flex: 1 }}
                  >
                    {t('common.cancel', { defaultValue: 'Renunță' })}
                  </button>
                  <Link
                    to="/profile"
                    className="auth-btn auth-btn--primary"
                    style={{ flex: 1, textAlign: 'center', padding: '12px' }}
                  >
                    {t('jobDetail.go_to_profile', { defaultValue: 'Completează profilul' })}
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleApply}>
                <div style={{ marginBottom: '24px' }}>
                  <div className="job-apply-modal__cv-banner">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--c-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                      <polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                    <span>
                      {t('jobDetail.applying_with_digital', {
                        defaultValue: 'Vei aplica folosind Profilul tău Digital.',
                      })}
                    </span>
                  </div>

                  <div style={{ marginTop: '20px' }}>
                    {!showCoverLetter ? (
                      <button
                        type="button"
                        onClick={() => setShowCoverLetter(true)}
                        className="job-apply-modal__cover-toggle"
                      >
                        + {t('jobDetail.add_cover_letter', { defaultValue: 'Adaugă scrisoare de intenție (Opțional)' })}
                      </button>
                    ) : (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '8px' }}>
                          <label htmlFor="cover-letter-input" style={{ fontWeight: '500' }}>
                            {t('jobDetail.message_for_employer', { defaultValue: 'Mesaj pentru angajator' })}
                          </label>
                          <select
                            style={{ padding: '4px 8px', borderRadius: '4px', border: '1px solid var(--c-border)', fontSize: '12px' }}
                            onChange={(e) => {
                              const tmpl = templates.find((item) => item.id === e.target.value)
                              if (tmpl) setCoverLetter(tmpl.text)
                            }}
                          >
                            {templates.map((tmpl) => (
                              <option key={tmpl.id} value={tmpl.id}>{tmpl.label}</option>
                            ))}
                          </select>
                        </div>
                        <textarea
                          id="cover-letter-input"
                          value={coverLetter}
                          onChange={(e) => setCoverLetter(e.target.value)}
                          rows={4}
                          className="job-form-textarea"
                          placeholder={t('jobDetail.cover_letter_placeholder', {
                            defaultValue: 'Spune-i angajatorului de ce ești persoana potrivită...',
                          })}
                          style={{ width: '100%', minHeight: '100px', resize: 'vertical' }}
                        />
                      </>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px' }}>
                  <button
                    type="button"
                    onClick={() => setApplyModalOpen(false)}
                    className="auth-btn auth-btn--secondary"
                    style={{ flex: 1 }}
                  >
                    {t('common.cancel', { defaultValue: 'Renunță' })}
                  </button>
                  <button
                    type="submit"
                    disabled={applying}
                    className="auth-btn auth-btn--primary"
                    style={{ flex: 1 }}
                  >
                    {applying
                      ? t('jobDetail.sending', { defaultValue: 'Se trimite...' })
                      : t('jobDetail.submit_application', { defaultValue: 'Trimite Aplicația' })}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
