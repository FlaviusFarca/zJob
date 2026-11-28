import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { isDigitalProfileComplete } from '../lib/profileValidation'
import { getCompanyInitials } from '../lib/companyInitials'
import {
  formatExperienceLevel,
  formatJobLocation,
  formatJobSalary,
  formatJobType,
  formatShortDate,
  formatWorkMode,
  getLocaleTag,
  parseFormattedBlocks,
} from '../lib/jobFormatting'
import FavoriteStar from '../components/FavoriteStar'
import ApplyJobModal from '../components/ApplyJobModal'
import { useDocumentMeta } from '../lib/useDocumentMeta'
import { useTranslation } from 'react-i18next'

function FormattedText({ text }) {
  const blocks = parseFormattedBlocks(text)
  if (blocks.length === 0) return null

  return (
    <div className="job-detail-prose">
      {blocks.map((block, idx) => {
        if (block.type === 'heading') {
          return (
            <h3 key={idx} className="job-detail-prose__subheading">
              {block.text}
            </h3>
          )
        }
        if (block.type === 'list') {
          return (
            <ul key={idx} className="job-detail-prose__list">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx}>{item}</li>
              ))}
            </ul>
          )
        }
        return (
          <p key={idx} className="job-detail-prose__p">
            {block.text}
          </p>
        )
      })}
    </div>
  )
}

export default function JobDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const { t, i18n } = useTranslation()
  const locale = getLocaleTag(i18n)

  const [job, setJob] = useState(null)
  const [loading, setLoading] = useState(true)
  const [applyModalOpen, setApplyModalOpen] = useState(false)

  const [hasApplied, setHasApplied] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [savingJob, setSavingJob] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState('')
  const copyTimerRef = useRef(null)

  const hasDigitalCv = isDigitalProfileComplete(profile)
  const isJobInactive = Boolean(job && job.status !== 'activ')

  useDocumentMeta({
    title: job ? `${job.title} — ${job.companies?.name || 'zJob'}` : undefined,
    description: job ? (job.description || job.title || '').replace(/\s+/g, ' ').slice(0, 155) : undefined,
  })

  useEffect(() => () => {
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current)
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setHasApplied(false)
    setIsSaved(false)
    setSaveError('')
    setCopyError('')
    setCopied(false)

    async function fetchJob() {
      const { data, error } = await supabase
        .from('jobs')
        .select('*, companies(*)')
        .eq('id', id)
        .single()

      if (!active) return

      if (!error && data) {
        setJob(data)
        const viewKey = `zjob:viewed_job:${id}`
        if (!sessionStorage.getItem(viewKey)) {
          sessionStorage.setItem(viewKey, '1')
          supabase.rpc('increment_job_views', { p_job_id: id })
        }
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
      } else {
        setJob(null)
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

      if (!active) return
      if (appRes.data) setHasApplied(true)
      if (savedRes.data) setIsSaved(true)
    }

    fetchJob()
    checkApplication()

    return () => {
      active = false
    }
  }, [id, profile])

  const handleSaveJob = async () => {
    if (!profile || profile.role !== 'candidat' || savingJob) return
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

  const handleShare = async () => {
    setCopyError('')
    const url = window.location.href
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = url
        textarea.setAttribute('readonly', '')
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
      }
      setCopied(true)
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopyError(t('jobDetail.copy_error'))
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

  if (loading) {
    return (
      <div className="dash-layout job-detail-layout">
        <main className="dash-main job-detail-page" aria-busy="true">
          <div className="job-detail-skeleton-back" aria-hidden="true" />
          <div className="job-detail-grid">
            <div className="app-card-skeleton job-detail-skeleton-hero" aria-hidden="true" />
            <div className="job-detail-sidebar">
              <div className="app-card-skeleton job-detail-skeleton-side" aria-hidden="true" />
            </div>
            <div className="app-card-skeleton job-detail-skeleton-body" aria-hidden="true" />
          </div>
        </main>
      </div>
    )
  }

  if (!job) {
    return (
      <div className="dash-layout job-detail-layout">
        <main className="dash-main job-detail-page">
          <div className="saved-jobs-empty">
            <div className="saved-jobs-empty__icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="7" width="20" height="14" rx="2" />
                <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
              </svg>
            </div>
            <h2>{t('jobDetail.not_found')}</h2>
            <Link to="/job-board" className="app-btn app-btn--secondary">
              <span aria-hidden="true">←</span> {t('jobDetail.back')}
            </Link>
          </div>
        </main>
      </div>
    )
  }

  const companyId = job.company_id || job.companies?.id
  const { label: workModeLabel } = formatWorkMode(job, t)
  const locationLabel = formatJobLocation(job, t)
  const experienceLabel = formatExperienceLevel(job.experience_level, t)
  const jobTypeLabel = formatJobType(job.job_type, t)
  const salaryText = formatJobSalary(job, locale, t)
  const postedLabel = formatShortDate(job.created_at, locale)

  const sections = [
    { id: 'about', title: t('jobDetail.about'), body: job.description },
    { id: 'responsibilities', title: t('jobDetail.responsibilities'), body: job.responsibilities },
    { id: 'requirements', title: t('jobDetail.requirements'), body: job.requirements },
    { id: 'benefits', title: t('jobDetail.benefits'), body: job.benefits },
  ].filter((section) => typeof section.body === 'string' && section.body.trim().length > 0)

  const actionAlert = saveError || copyError
  const saveTooltip = isSaved ? t('jobDetail.remove_saved') : t('jobDetail.save_job')

  return (
    <div className="dash-layout job-detail-layout">
      <main className="dash-main job-detail-page">
        <nav className="job-detail__nav" aria-label={t('jobDetail.back')}>
          <Link to="/job-board" className="page-back-link">
            <span aria-hidden="true">←</span>
            <span>{t('jobDetail.back')}</span>
          </Link>
        </nav>

        <div className="job-detail-grid">
          {/* Hero Header Card */}
          <header className="job-detail-card job-detail-hero">
            <div className="job-detail-hero__main">
              <div className="job-detail-hero__avatar" aria-hidden="true">
                {job.companies?.logo_url ? (
                  <img
                    src={job.companies.logo_url}
                    alt=""
                    className="saved-job-card__avatar-img"
                    loading="lazy"
                  />
                ) : (
                  getCompanyInitials(job.companies?.name)
                )}
              </div>

              <div className="job-detail-hero__body">
                <div className="job-detail-hero__title-row">
                  <h1 className="job-detail-hero__title">{job.title}</h1>
                  {hasApplied && (
                    <span className="saved-job-card__status-badge saved-job-card__status-badge--applied">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                      <span>{t('jobDetail.applied_badge')}</span>
                    </span>
                  )}
                  {isJobInactive && (
                    <span className="saved-job-card__status-badge saved-job-card__status-badge--inactive">
                      {t('savedJobs.inactive')}
                    </span>
                  )}
                </div>

                {job.companies?.name && (
                  <div className="job-detail-hero__company">
                    {companyId ? (
                      <Link to={`/companies/${companyId}`} className="job-detail-hero__company-link">
                        <span>{job.companies.name}</span>
                        {job.companies.is_domain_verified && (
                          <span
                            className="app-card__verified-badge"
                            title={t('companyPublic.verified_domain')}
                            aria-label={t('companyPublic.verified_domain')}
                          >
                            ✓
                          </span>
                        )}
                      </Link>
                    ) : (
                      <span>{job.companies.name}</span>
                    )}
                  </div>
                )}

                <div className="saved-job-card__attributes">
                  <span className="saved-job-chip saved-job-chip--mode">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="2" y="3" width="20" height="14" rx="2" />
                      <path d="M8 21h8" />
                      <path d="M12 17v4" />
                    </svg>
                    <span>{workModeLabel}</span>
                  </span>

                  <span className="saved-job-chip">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                    <span>{locationLabel}</span>
                  </span>

                  {experienceLabel && (
                    <span className="saved-job-chip">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="2" y="7" width="20" height="14" rx="2" />
                        <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
                      </svg>
                      <span>{experienceLabel}</span>
                    </span>
                  )}

                  {jobTypeLabel && (
                    <span className="saved-job-chip">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                      <span>{jobTypeLabel}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </header>

          {/* Sticky Sidebar (Action & Company Summary) */}
          <aside className="job-detail-sidebar">
            <section className="job-detail-card job-detail-action-card" aria-label={t('jobDetail.apply_now')}>
              {salaryText && (
                <div className="job-detail-action-card__salary-block">
                  <span className="job-detail-action-card__label">{t('jobDetail.salary')}</span>
                  <div className="job-detail-action-card__salary">{salaryText}</div>
                </div>
              )}

              {postedLabel && (
                <div className="job-detail-action-card__posted">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4" />
                    <path d="M8 2v4" />
                    <path d="M3 10h18" />
                  </svg>
                  <span>{t('jobDetail.posted_on', { date: postedLabel })}</span>
                </div>
              )}

              {actionAlert && (
                <div className="job-detail-action-card__error" role="alert">
                  {actionAlert}
                </div>
              )}

              <div className="job-detail-action-card__cta-stack">
                {!user || !profile ? (
                  <Link to="/auth" className="job-detail-cta-primary">
                    {t('jobDetail.sign_in_apply')}
                  </Link>
                ) : profile.role === 'candidat' ? (
                  hasApplied ? (
                    <div className="job-detail-applied-group">
                      <div className="job-detail-applied-note">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M20 6 9 17l-5-5" />
                        </svg>
                        <span>{t('jobDetail.already_applied')}</span>
                      </div>
                      <Link to={`/applications?job=${job.id}`} className="job-detail-cta-secondary">
                        <span>{t('jobDetail.view_application')}</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                    </div>
                  ) : isJobInactive ? (
                    <button type="button" className="job-detail-cta-primary" disabled>
                      {t('savedJobs.inactive')}
                    </button>
                  ) : (
                    <button type="button" onClick={handleOpenApply} className="job-detail-cta-primary">
                      {t('jobDetail.apply_now')}
                    </button>
                  )
                ) : null}

                <div className="job-detail-secondary-actions">
                  <button
                    type="button"
                    onClick={handleShare}
                    className={`job-detail-share-btn ${copied ? 'is-copied' : ''}`}
                  >
                    {copied ? (
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    ) : (
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="18" cy="5" r="3" />
                        <circle cx="6" cy="12" r="3" />
                        <circle cx="18" cy="19" r="3" />
                        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                        <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                      </svg>
                    )}
                    <span>{copied ? t('jobDetail.copied') : t('jobDetail.share')}</span>
                  </button>

                  {profile?.role === 'candidat' && (
                    <button
                      type="button"
                      onClick={handleSaveJob}
                      disabled={savingJob}
                      className={`job-detail-star-btn ${isSaved ? 'is-saved' : ''}`}
                      title={saveTooltip}
                      aria-label={saveTooltip}
                      aria-pressed={isSaved}
                      data-tooltip={saveTooltip}
                    >
                      <FavoriteStar size={18} filled={isSaved} />
                    </button>
                  )}
                </div>

                <div className="sr-only" aria-live="polite" aria-atomic="true">
                  {copied ? t('jobDetail.copied') : ''}
                </div>
              </div>
            </section>

            {job.companies && (
              <section className="job-detail-card job-detail-company-card">
                <h2 className="job-detail-company-card__heading">
                  {t('jobDetail.about_company', { company: job.companies.name })}
                </h2>

                <div className="job-detail-company-card__identity">
                  <div className="job-detail-company-card__avatar" aria-hidden="true">
                    {job.companies.logo_url ? (
                      <img
                        src={job.companies.logo_url}
                        alt=""
                        className="saved-job-card__avatar-img"
                        loading="lazy"
                      />
                    ) : (
                      getCompanyInitials(job.companies.name)
                    )}
                  </div>

                  <div className="job-detail-company-card__meta">
                    <div className="job-detail-company-card__name-row">
                      <span className="job-detail-company-card__name">{job.companies.name}</span>
                      {job.companies.is_domain_verified && (
                        <span
                          className="app-card__verified-badge"
                          title={t('companyPublic.verified_domain')}
                          aria-label={t('companyPublic.verified_domain')}
                        >
                          ✓
                        </span>
                      )}
                    </div>

                    {job.companies.address && (
                      <p className="job-detail-company-card__address">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                        <span>{job.companies.address}</span>
                      </p>
                    )}
                  </div>
                </div>

                {job.companies.description?.trim() && (
                  <p className="job-detail-company-card__desc">{job.companies.description}</p>
                )}

                {companyId && (
                  <Link to={`/companies/${companyId}`} className="job-detail-company-card__link">
                    <span>{t('jobDetail.view_company_profile')}</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                )}
              </section>
            )}
          </aside>

          {/* Role Details Sections */}
          <article className="job-detail-card job-detail-content">
            {sections.map((section) => (
              <section key={section.id} className="job-detail-section">
                <h2>{section.title}</h2>
                <FormattedText text={section.body} />
              </section>
            ))}
          </article>
        </div>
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
