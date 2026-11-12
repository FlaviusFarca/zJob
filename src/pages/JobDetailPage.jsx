import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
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

  const templates = [
    { id: '', label: 'Scrie propriul mesaj (Fără șablon)', text: '' },
    { id: 'standard', label: 'Șablon Standard', text: 'Bună ziua,\n\nVă scriu pentru a-mi exprima interesul pentru poziția disponibilă în cadrul companiei dumneavoastră. Vă rog să găsiți atașat CV-ul meu cu detaliile experienței mele.\n\nAștept cu interes un răspuns din partea dumneavoastră.\n\nCu stimă,' },
    { id: 'scurt', label: 'Scurt și la obiect', text: 'Bună ziua,\n\nDoresc să aplic pentru acest rol deoarece consider că experiența mea se pliază pe cerințele dumneavoastră. Găsiți CV-ul meu atașat.\n\nMulțumesc,' },
    { id: 'creativ', label: 'Entuziast', text: 'Salutare echipei!\n\nUrmăresc activitatea companiei de ceva timp și aș fi extrem de încântat să mă alătur vouă pe această poziție. Sunt motivat și gata să aduc un impact pozitiv. Sper să ne cunoaștem curând la un interviu!\n\nToate cele bune,' }
  ]
  
  // CV Digital valid = about_me >=20 chr SAU cel putin o abilitate SAU o experienta
  const hasDigitalCv = Boolean(
    (profile?.about_me?.trim().length >= 20) ||
    (profile?.skills?.length > 0) ||
    (profile?.work_experience?.length > 0)
  )
  const hasPdfCv = Boolean(profile?.cv_url)
  const canApply = hasDigitalCv || hasPdfCv
  
  const savedCvChoice = localStorage.getItem('cvChoice')
  const [cvChoice, setCvChoice] = useState(
    savedCvChoice || (hasPdfCv && hasDigitalCv ? 'both' : hasPdfCv ? 'pdf' : 'digital')
  )

  const [showCoverLetter, setShowCoverLetter] = useState(false)

  const [hasApplied, setHasApplied] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [savingJob, setSavingJob] = useState(false)
  const [saveError, setSaveError] = useState('')

  useEffect(() => {
    if (!job) return undefined
    const previousTitle = document.title
    const descriptionTag = document.querySelector('meta[name="description"]')
    const previousDescription = descriptionTag?.getAttribute('content')
    document.title = `${job.title} — ${job.companies?.name || 'zJob'}`
    if (descriptionTag) descriptionTag.setAttribute('content', (job.description || job.title).replace(/\s+/g, ' ').slice(0, 160))
    return () => {
      document.title = previousTitle
      if (descriptionTag && previousDescription !== null) descriptionTag.setAttribute('content', previousDescription)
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
      const { data: appData } = await supabase
        .from('applications')
        .select('id')
        .eq('job_id', id)
        .eq('candidate_id', profile.id)
        .single()
      if (appData) setHasApplied(true)

      const { data: savedData } = await supabase
        .from('saved_jobs')
        .select('id')
        .eq('job_id', id)
        .eq('candidate_id', profile.id)
        .single()
      if (savedData) setIsSaved(true)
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
    setApplyError('')
    setApplying(true)
    
    // Fallback in case state wasn't updated correctly
    let finalCvChoice = cvChoice
    if (!hasDigitalCv && hasPdfCv) finalCvChoice = 'pdf'
    if (hasDigitalCv && !hasPdfCv) finalCvChoice = 'digital'

    try {
      if (hasPdfCv && hasDigitalCv) {
        localStorage.setItem('cvChoice', finalCvChoice)
      }

      const { error } = await supabase
        .from('applications')
        .insert({
          job_id: id,
          candidate_id: profile.id,
          cover_letter: coverLetter,
          cv_type: finalCvChoice,
          status: 'noua'
        })
      
      if (error) throw error
      
      setHasApplied(true)
      setApplyModalOpen(false)
    } catch (err) {
      setApplyError(err.message || 'Eroare la trimiterea aplicației. Ai mai aplicat cumva la acest job?')
    } finally {
      setApplying(false)
    }
  }

  const formatExperience = (exp) => {
    const map = {
      'fara experienta': t('jobBoard.no_experience'),
      'entry': t('jobBoard.entry'),
      'mid': t('jobBoard.mid'),
      'senior': t('jobBoard.senior'),
      'executiv': t('jobBoard.executive')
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
              <h1 className="job-detail__title">{job.title}</h1>
              <div className="job-detail__company">
                {job.companies?.name}
              </div>
            </div>

            ) : (!user || !profile) ? (
              <Link to="/auth" className="auth-btn auth-btn--primary" style={{ width: 'auto', padding: '10px 24px' }}>{t('jobDetail.sign_in_apply')}</Link>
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
              <span style={{ display: 'block', fontSize: '12px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', marginBottom: '4px' }}>{t('jobDetail.location')}</span>
              <span style={{ fontWeight: '500' }}>{[job.city, job.country].filter(Boolean).join(', ') || (job.work_mode === 'remote' || job.is_remote ? t('jobBoard.anywhere') : t('jobBoard.location_unspecified'))}</span>
            </div>
            <div>
              <span className="job-detail__meta-label">{t('jobDetail.work_mode')}</span>
              <span className="job-detail__work-mode">{job.work_mode === 'hybrid' ? t('jobBoard.hybrid') : job.work_mode === 'remote' || job.is_remote ? t('jobBoard.remote') : t('jobBoard.on_site')}</span>
            </div>
            <div>
              <span style={{ display: 'block', fontSize: '12px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', marginBottom: '4px' }}>{t('jobDetail.job_type')}</span>
              <span style={{ fontWeight: '500' }}>{job.job_type}</span>
            </div>
            <div>
              <span style={{ display: 'block', fontSize: '12px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', marginBottom: '4px' }}>{t('jobDetail.experience')}</span>
              <span style={{ fontWeight: '500' }}>{formatExperience(job.experience_level)}</span>
            </div>
            {(job.salary_min || job.salary_max) && (
              <div>
                <span style={{ display: 'block', fontSize: '12px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', marginBottom: '4px' }}>{t('jobDetail.salary')}</span>
                <span style={{ fontWeight: '600', color: 'var(--c-accent)' }}>
                  {job.salary_min && job.salary_max
                    ? `${job.salary_min.toLocaleString()} – ${job.salary_max.toLocaleString()} RON/${t('jobDetail.month')}`
                    : job.salary_min
                    ? `${t('jobBoard.from')} ${job.salary_min.toLocaleString()} RON/${t('jobDetail.month')}`
                    : `${t('jobBoard.up_to')} ${job.salary_max.toLocaleString()} RON/${t('jobDetail.month')}`
                  }
                </span>
              </div>
            )}
            <div>
              <span style={{ display: 'block', fontSize: '12px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', marginBottom: '4px' }}>{t('jobDetail.posted')}</span>
              <span style={{ fontWeight: '500' }}>{new Date(job.created_at).toLocaleDateString(i18n.resolvedLanguage === 'en' ? 'en-GB' : 'ro-RO')}</span>
            </div>
          </div>

          <div className="job-detail__sections">
            <section className="job-detail__section">
              <h2>{t('jobDetail.about')}</h2>
              <div>{job.description}</div>
            </section>
            {job.responsibilities?.trim() && <section className="job-detail__section">
              <h2>{t('jobDetail.responsibilities')}</h2>
              <div>{job.responsibilities}</div>
            </section>}
            {job.requirements?.trim() && <section className="job-detail__section">
              <h2>{t('jobDetail.requirements')}</h2>
              <div>{job.requirements}</div>
            </section>}
            {job.benefits?.trim() && <section className="job-detail__section">
              <h2>{t('jobDetail.benefits')}</h2>
              <div>{job.benefits}</div>
            </section>}
          </div>
        </article>
      </main>

      {/* Apply Modal */}
      {applyModalOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div style={{ background: '#fff', padding: '32px', borderRadius: '12px', width: '100%', maxWidth: '500px' }}>
            <h2 style={{ margin: '0 0 16px' }}>Aplică pentru {job.title}</h2>
            {applyError && <div className="auth-alert auth-alert--error">{applyError}</div>}
            
            {!canApply ? (
              <div style={{ marginBottom: '24px' }}>
                <div className="auth-alert auth-alert--warn">
                  <strong>Atenție!</strong> Nu ai completat secțiunea "Despre Mine" din profil și nici nu ai încărcat un CV PDF. Nu poți aplica la joburi fără un CV.
                </div>
                <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
                  <button type="button" onClick={() => setApplyModalOpen(false)} className="auth-btn auth-btn--secondary" style={{ flex: 1 }}>Renunță</button>
                  <Link to="/profile" className="auth-btn auth-btn--primary" style={{ flex: 1, textAlign: 'center', padding: '12px' }}>Mergi la Profil (Adaugă CV)</Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleApply}>
                <div style={{ marginBottom: '24px' }}>
                  
                  {/* CV Choice if both available */}
                  {hasPdfCv && hasDigitalCv ? (
                    <div style={{ marginBottom: '20px', padding: '16px', background: 'var(--c-bg)', borderRadius: '8px', border: '1px solid var(--c-border)' }}>
                      <label style={{ display: 'block', fontWeight: '600', marginBottom: '12px', fontSize: '14px' }}>Alege cu ce CV dorești să aplici:</label>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '14px' }}>
                          <input type="radio" name="cvChoice" checked={cvChoice === 'both'} onChange={() => setCvChoice('both')} />
                          Ambele (Profilul Digital + PDF)
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '14px' }}>
                          <input type="radio" name="cvChoice" checked={cvChoice === 'digital'} onChange={() => setCvChoice('digital')} />
                          Doar Profilul Digital
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '14px' }}>
                          <input type="radio" name="cvChoice" checked={cvChoice === 'pdf'} onChange={() => setCvChoice('pdf')} />
                          Doar CV-ul PDF
                        </label>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px', background: 'rgba(52, 211, 153, 0.1)', borderRadius: '8px', marginBottom: '16px', border: '1px solid rgba(52, 211, 153, 0.3)' }}>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--c-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                        <polyline points="22 4 12 14.01 9 11.01"/>
                      </svg>
                      <span style={{ fontSize: '14px', color: 'var(--c-dark)', fontWeight: 500 }}>
                        Vei aplica automat cu {hasDigitalCv ? 'Profilul tău Digital' : 'CV-ul tău PDF'}.
                      </span>
                    </div>
                  )}

                  <div style={{ marginTop: '24px' }}>
                    {!showCoverLetter ? (
                      <button 
                        type="button" 
                        onClick={() => setShowCoverLetter(true)}
                        style={{ background: 'transparent', border: '1px dashed var(--c-border)', width: '100%', padding: '12px', borderRadius: '8px', color: 'var(--c-accent)', fontWeight: 600, cursor: 'pointer' }}
                      >
                        + Adaugă scrisoare de intenție (Opțional)
                      </button>
                    ) : (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                          <label style={{ fontWeight: '500' }}>Mesaj pentru angajator</label>
                          <select 
                            style={{ padding: '4px 8px', borderRadius: '4px', border: '1px solid var(--c-border)', fontSize: '12px' }}
                            onChange={(e) => {
                              const tmpl = templates.find(t => t.id === e.target.value)
                              if (tmpl) setCoverLetter(tmpl.text)
                            }}
                          >
                            {templates.map(t => (
                              <option key={t.id} value={t.id}>{t.label}</option>
                            ))}
                          </select>
                        </div>
                        <textarea 
                          value={coverLetter} 
                          onChange={e => setCoverLetter(e.target.value)} 
                          rows={4} 
                          className="job-form-textarea" 
                          placeholder="Spune-i angajatorului de ce ești persoana potrivită..."
                          style={{ width: '100%', minHeight: '100px', resize: 'vertical' }}
                        />
                      </>
                    )}
                  </div>
              </div>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button type="button" onClick={() => setApplyModalOpen(false)} className="auth-btn auth-btn--secondary" style={{ flex: 1 }}>Renunță</button>
                <button type="submit" disabled={applying} className="auth-btn auth-btn--primary" style={{ flex: 1 }}>
                  {applying ? 'Se trimite...' : 'Trimite Aplicația'}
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
