import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import ChatWindow from '../components/ChatWindow'
import CustomSelect from '../components/CustomSelect'
import { useTranslation } from 'react-i18next'

const APPLICATION_PAGE_SIZE = 20
const APPLICATION_SELECT = `
  id, status, created_at, rejection_reason, job_id, cover_letter, cv_type,
  jobs(
    id, title, city, country, is_remote, work_mode, job_type, experience_level, salary_min, salary_max, status, company_id,
    companies(id, name, is_domain_verified, owner:profiles!owner_id(id, first_name, last_name))
  ),
  interviews(id, scheduled_at, meeting_link, message, status, created_at),
  application_timeline(id, status, created_at)
`

const VALID_STATUS_FILTERS = new Set(['all', 'noua', 'vizualizata', 'interviews', 'acceptata', 'respinsa', 'expirata'])
const EXPERIENCE_KEYS = {
  'fara experienta': 'jobBoard.no_experience',
  entry: 'jobBoard.entry',
  mid: 'jobBoard.mid',
  senior: 'jobBoard.senior',
  executiv: 'jobBoard.executive',
}

const ONGOING_STATUSES = ['noua', 'vizualizata']
const COMPLETED_STATUSES = ['acceptata', 'respinsa', 'expirata']

function normalizeApplication(app) {
  return {
    ...app,
    interviews: [...(app.interviews || [])].sort(
      (a, b) => new Date(a.scheduled_at || a.created_at) - new Date(b.scheduled_at || b.created_at)
    ),
    application_timeline: [...(app.application_timeline || [])].sort(
      (a, b) => new Date(a.created_at) - new Date(b.created_at)
    ),
  }
}

function getCompanyInitials(name) {
  if (!name) return '?'
  const cleaned = name
    .replace(/\b(s\.?r\.?l\.?|s\.?a\.?|p\.?f\.?a\.?|llc|inc\.?|ltd\.?|gmbh)\b/gi, '')
    .trim()
  const words = (cleaned || name).split(/\s+/)
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

function formatRelativeDate(dateString, language, t) {
  const isEn = language.startsWith('en')
  const date = new Date(dateString)
  const now = new Date()
  const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24))
  const formattedExact = date.toLocaleDateString(language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

  if (diffDays <= 0) {
    return {
      relative: t('candidateApplications.submitted_relative', { time: t('candidateApplications.today', { defaultValue: isEn ? 'Today' : 'Astăzi' }), defaultValue: isEn ? 'Submitted today' : 'Trimisă astăzi' }),
      exact: formattedExact,
    }
  }
  if (diffDays === 1) {
    return {
      relative: t('candidateApplications.submitted_relative', { time: t('candidateApplications.yesterday', { defaultValue: isEn ? 'Yesterday' : 'Ieri' }), defaultValue: isEn ? 'Submitted yesterday' : 'Trimisă ieri' }),
      exact: formattedExact,
    }
  }
  if (diffDays < 30) {
    return {
      relative: t('candidateApplications.submitted_relative', { time: t('candidateApplications.days_ago', { count: diffDays, defaultValue: isEn ? `${diffDays} days ago` : `Acum ${diffDays} zile` }), defaultValue: isEn ? `Submitted ${diffDays} days ago` : `Trimisă acum ${diffDays} zile` }),
      exact: formattedExact,
    }
  }
  return { relative: formattedExact, exact: formattedExact }
}

function getPipelineStage(app) {
  const hasInterview = app.interviews?.some(i => i.status === 'propus' || i.status === 'acceptat')
  if (app.status === 'acceptata') return { step: 4, outcome: 'accepted' }
  if (app.status === 'respinsa') return { step: 4, outcome: 'rejected' }
  if (app.status === 'expirata') return { step: 4, outcome: 'expired' }
  if (hasInterview) return { step: 3, outcome: 'active' }
  if (app.status === 'vizualizata') return { step: 2, outcome: 'active' }
  return { step: 1, outcome: 'active' }
}

function ConfirmActionModal({ dialogData, isProcessing, onCancel, onConfirm }) {
  const { t } = useTranslation()
  const cancelRef = useRef(null)
  const titleId = useId()
  const descId = useId()
  const isOpen = Boolean(dialogData)

  useEffect(() => {
    if (isOpen) {
      cancelRef.current?.focus()
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isProcessing) onCancel()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isProcessing, onCancel])

  if (!dialogData) return null

  const { app, isOngoing } = dialogData
  const jobTitle = app.jobs?.title || ''
  const companyName = app.jobs?.companies?.name || ''

  return (
    <div
      className="app-modal-backdrop"
      onClick={() => !isProcessing && onCancel()}
      role="presentation"
    >
      <div
        className="app-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={titleId} className="app-modal__title">
          {isOngoing
            ? t('candidateApplications.withdraw_modal_title', {
                role: jobTitle,
                defaultValue: `Retragi aplicația pentru ${jobTitle}?`,
              })
            : t('candidateApplications.delete_modal_title', {
                role: jobTitle,
                defaultValue: `Elimini ${jobTitle} din istoric?`,
              })}
        </h2>
        <p id={descId} className="app-modal__body">
          {isOngoing
            ? t('candidateApplications.withdraw_modal_desc', {
                company: companyName,
                defaultValue: `Angajatorul (${companyName}) nu va mai avea acces la această candidatură. Acțiunea este definitivă și nu poate fi anulată.`,
              })
            : t('candidateApplications.delete_modal_desc', {
                company: companyName,
                defaultValue: `Această înregistrare pentru ${companyName} va fi ștearsă definitiv din istoricul tău de aplicații.`,
              })}
        </p>
        <div className="app-modal__actions">
          <button
            ref={cancelRef}
            type="button"
            className="app-btn app-btn--secondary"
            onClick={onCancel}
            disabled={isProcessing}
          >
            {t('candidateApplications.keep_application', { defaultValue: 'Păstrează aplicația' })}
          </button>
          <button
            type="button"
            className="app-btn app-btn--danger"
            onClick={() => onConfirm(app.id)}
            disabled={isProcessing}
          >
            {isProcessing
              ? t('candidateApplications.withdrawing', { defaultValue: 'Se procesează...' })
              : isOngoing
                ? t('candidateApplications.withdraw', { defaultValue: 'Retrage aplicația' })
                : t('common.delete', { defaultValue: 'Elimină din istoric' })}
          </button>
        </div>
      </div>
    </div>
  )
}

function ApplicationItem({
  app,
  isHighlighted,
  withdrawingId,
  respondingInterviewId,
  onRequestWithdraw,
  onInterviewResponse,
}) {
  const { t, i18n } = useTranslation()
  const panelId = useId()
  const isEn = i18n.resolvedLanguage?.startsWith('en')
  const language = isEn ? 'en-GB' : 'ro-RO'
  const job = app.jobs
  const pendingInterview = app.interviews?.find(i => i.status === 'propus')
  const acceptedInterview = app.interviews?.find(i => i.status === 'acceptat')
  const [isOpen, setIsOpen] = useState(Boolean(pendingInterview))

  useEffect(() => {
    if (isHighlighted) setIsOpen(true)
  }, [isHighlighted])

  if (!job) return null

  const statusLabel = (status) =>
    t(`candidateApplications.status.${status}`, { defaultValue: status })

  const workMode =
    job.work_mode === 'hybrid'
      ? t('jobBoard.hybrid', { defaultValue: 'Hybrid' })
      : job.work_mode === 'remote' || job.is_remote
        ? t('jobBoard.remote', { defaultValue: 'Remote' })
        : t('jobBoard.on_site', { defaultValue: 'On-site' })

  const location =
    [job.city, job.country].filter(Boolean).join(', ') ||
    (job.work_mode === 'remote' || job.is_remote
      ? t('jobBoard.anywhere', { defaultValue: 'Oriunde' })
      : t('jobBoard.location_unspecified', { defaultValue: 'Locație nespecificată' }))

  const appliedDate = formatRelativeDate(app.created_at, language, t)
  const pipeline = getPipelineStage(app)
  const isOngoing = ONGOING_STATUSES.includes(app.status)
  const companyId = job.company_id || job.companies?.id
  const isJobInactive = job.status && job.status !== 'activ'
  const experienceLabel = job.experience_level
    ? (EXPERIENCE_KEYS[job.experience_level] ? t(EXPERIENCE_KEYS[job.experience_level]) : job.experience_level)
    : ''
  const salaryLabel =
    job.salary_min && job.salary_max
      ? `${job.salary_min.toLocaleString(language)} – ${job.salary_max.toLocaleString(language)} RON`
      : job.salary_min
        ? `${t('jobBoard.from', { defaultValue: 'De la' })} ${job.salary_min.toLocaleString(language)} RON`
        : job.salary_max
          ? `${t('jobBoard.up_to', { defaultValue: 'Până la' })} ${job.salary_max.toLocaleString(language)} RON`
          : ''
  const cvTypeLabel =
    app.cv_type === 'pdf'
      ? t('candidateApplications.cv_type_pdf', { defaultValue: 'CV PDF atașat' })
      : app.cv_type === 'both'
        ? t('candidateApplications.cv_type_both', { defaultValue: 'Profil digital + CV PDF' })
        : t('candidateApplications.cv_type_digital', { defaultValue: 'Profil digital zJob' })
  const hasActiveInterview = Boolean(pendingInterview || acceptedInterview)

  const stageSteps = [
    t('candidateApplications.stage_submitted', { defaultValue: isEn ? 'Submitted' : 'Trimisă' }),
    t('candidateApplications.stage_viewed', { defaultValue: isEn ? 'Viewed' : 'Vizualizată' }),
    t('candidateApplications.stage_interview', { defaultValue: isEn ? 'Interview' : 'Interviu' }),
    pipeline.outcome === 'accepted'
      ? t('candidateApplications.status.acceptata', { defaultValue: isEn ? 'Accepted' : 'Acceptată' })
      : pipeline.outcome === 'rejected'
        ? t('candidateApplications.status.respinsa', { defaultValue: isEn ? 'Rejected' : 'Respinsă' })
        : pipeline.outcome === 'expired'
          ? t('candidateApplications.status.expirata', { defaultValue: isEn ? 'Expired' : 'Expirată' })
          : t('candidateApplications.stage_decision', { defaultValue: isEn ? 'Decision' : 'Decizie' }),
  ]

  return (
    <article
      id={`application-card-${app.id}`}
      className={[
        'app-card',
        pendingInterview ? 'app-card--action-required' : '',
        isHighlighted ? 'app-card--flash' : '',
        isOpen ? 'app-card--open' : '',
      ].filter(Boolean).join(' ')}
      data-status={app.status}
    >
      <div className="app-card__header">
        <div className="app-card__identity">
          <div className="app-card__avatar" aria-hidden="true">
            {getCompanyInitials(job.companies?.name)}
          </div>

          <div className="app-card__main">
            <div className="app-card__title-row">
              <h3 className="app-card__title">
                <Link to={`/job-board/${job.id}`} className="app-card__title-link">
                  {job.title}
                </Link>
              </h3>

              {isJobInactive && (
                <span className="saved-job-card__inactive-badge">
                  {t('savedJobs.inactive', { defaultValue: 'Anunț inactiv' })}
                </span>
              )}

              {pendingInterview && (
                <span className="app-card__interview-pill app-card__interview-pill--pending">
                  {t('candidateApplications.interview_invitation', { defaultValue: 'Invitație la interviu' })}
                </span>
              )}

              {!pendingInterview && acceptedInterview && (
                <span className="app-card__interview-pill app-card__interview-pill--accepted">
                  {t('candidateApplications.interview_scheduled', { defaultValue: 'Interviu programat' })} ·{' '}
                  {new Date(acceptedInterview.scheduled_at).toLocaleDateString(language, {
                    day: 'numeric',
                    month: 'short',
                  })}
                </span>
              )}
            </div>

            <div className="app-card__company">
              {companyId ? (
                <Link to={`/companies/${companyId}`} className="app-card__company-link">
                  <span>{job.companies?.name}</span>
                  {job.companies?.is_domain_verified && (
                    <span
                      className="app-card__verified-badge"
                      title={t('companyPublic.verified_domain', { defaultValue: 'Domeniu verificat' })}
                      aria-label={t('companyPublic.verified_domain', { defaultValue: 'Domeniu verificat' })}
                    >
                      ✓
                    </span>
                  )}
                </Link>
              ) : (
                <span>{job.companies?.name}</span>
              )}
            </div>

            <div className="app-card__meta">
              <span>{workMode}</span>
              <span className="app-card__dot" aria-hidden="true">·</span>
              <span>{location}</span>
              {experienceLabel && (
                <>
                  <span className="app-card__dot" aria-hidden="true">·</span>
                  <span>{experienceLabel}</span>
                </>
              )}
              <span className="app-card__dot" aria-hidden="true">·</span>
              <span>{t(`jobTypes.${job.job_type}`, { defaultValue: job.job_type })}</span>
              {salaryLabel && (
                <>
                  <span className="app-card__dot" aria-hidden="true">·</span>
                  <span className="app-card__salary-text">{salaryLabel}</span>
                </>
              )}
              <span className="app-card__dot" aria-hidden="true">·</span>
              <time dateTime={app.created_at} title={appliedDate.exact}>
                {appliedDate.relative}
              </time>
            </div>
          </div>
        </div>

        <div className="app-card__controls">
          <span className="app-card__status" data-status={app.status}>
            <span className="app-card__status-dot" aria-hidden="true" />
            {statusLabel(app.status)}
          </span>

          <button
            type="button"
            className="app-card__toggle"
            aria-expanded={isOpen}
            aria-controls={panelId}
            onClick={() => setIsOpen(prev => !prev)}
          >
            <span>
              {isOpen
                ? t('candidateApplications.hide_details', { defaultValue: isEn ? 'Hide details' : 'Ascunde detalii' })
                : t('candidateApplications.details', { defaultValue: isEn ? 'Details' : 'Detalii' })}
            </span>
            <svg
              className="app-card__chevron"
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m4 6 4 4 4-4" />
            </svg>
          </button>
        </div>
      </div>

      {isOpen && (
        <div id={panelId} className="app-card__panel">
          <div className="app-card__stepper" aria-label={t('candidateApplications.timeline', { defaultValue: 'Progres aplicație' })}>
            {stageSteps.map((stepLabel, idx) => {
              const stepNumber = idx + 1
              const isCompleted = stepNumber < pipeline.step
              const isCurrent = stepNumber === pipeline.step
              return (
                <div
                  key={stepLabel}
                  className={[
                    'app-card__step',
                    isCompleted ? 'is-completed' : '',
                    isCurrent ? 'is-current' : '',
                    isCurrent ? `is-${pipeline.outcome}` : '',
                  ].filter(Boolean).join(' ')}
                >
                  <span className="app-card__step-bar" aria-hidden="true" />
                  <span className="app-card__step-label">{stepLabel}</span>
                </div>
              )
            })}
          </div>

          {app.status === 'expirata' && (
            <p className="app-card__expired-note">
              {t('candidateApplications.expired_note', {
                defaultValue: 'Această aplicație a expirat fără un răspuns din partea angajatorului.',
              })}
            </p>
          )}

          {app.interviews?.length > 0 && (
            <div className="app-card__interviews">
              {app.interviews.map(interview => {
                const isResponding = respondingInterviewId === interview.id
                return (
                  <div
                    key={interview.id}
                    className={`app-card__interview app-card__interview--${interview.status}`}
                  >
                    <div className="app-card__interview-header">
                      <h4>
                        {interview.status === 'propus'
                          ? t('candidateApplications.interview_invitation', { defaultValue: 'Invitație la interviu' })
                          : interview.status === 'acceptat'
                            ? t('candidateApplications.interview_scheduled', { defaultValue: 'Interviu programat' })
                            : t('candidateApplications.interview_declined', { defaultValue: 'Invitație refuzată' })}
                      </h4>
                    </div>

                    <dl className="app-card__interview-grid">
                      <div>
                        <dt>{t('candidateApplications.date', { defaultValue: 'Data și ora' })}</dt>
                        <dd>{new Date(interview.scheduled_at).toLocaleString(language)}</dd>
                      </div>
                      {interview.meeting_link && (
                        <div>
                          <dt>{t('candidateApplications.location_link', { defaultValue: 'Link / Locație' })}</dt>
                          <dd>
                            <a href={interview.meeting_link} target="_blank" rel="noopener noreferrer">
                              {interview.meeting_link}
                            </a>
                          </dd>
                        </div>
                      )}
                      {interview.message && (
                        <div className="app-card__interview-msg">
                          <dt>{t('candidateApplications.message', { defaultValue: 'Mesaj angajator' })}</dt>
                          <dd>{interview.message}</dd>
                        </div>
                      )}
                    </dl>

                    {interview.status === 'propus' && (
                      <div className="app-card__interview-footer">
                        <div className="app-card__interview-actions">
                          <button
                            type="button"
                            className="app-btn app-btn--primary"
                            disabled={isResponding}
                            onClick={() => onInterviewResponse(interview.id, app.id, 'acceptat')}
                          >
                            {isResponding
                              ? t('candidateApplications.withdrawing', { defaultValue: 'Se procesează...' })
                              : t('candidateApplications.confirm_attendance', { defaultValue: 'Confirmă prezența' })}
                          </button>
                          <button
                            type="button"
                            className="app-btn app-btn--secondary"
                            disabled={isResponding}
                            onClick={() => onInterviewResponse(interview.id, app.id, 'respins')}
                          >
                            {t('candidateApplications.decline', { defaultValue: 'Refuză' })}
                          </button>
                        </div>
                        <p className="app-card__interview-note">
                          {t('candidateApplications.reschedule_hint', {
                            defaultValue: 'Dacă intervalul nu ți se potrivește, poți refuza și solicita reprogramarea.',
                          })}
                        </p>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {(app.status === 'acceptata' || hasActiveInterview) && job.companies?.owner && (
            <section className="app-card__chat">
              <h4 className="app-card__section-title">
                {t('candidateApplications.chat_with_employer', { defaultValue: 'Mesaje cu angajatorul' })}
              </h4>
              <ChatWindow applicationId={app.id} otherUser={job.companies.owner} />
            </section>
          )}

          <section className="app-card__snapshot" aria-label={t('candidateApplications.application_snapshot', { defaultValue: 'Detalii candidatură' })}>
            <div className="app-card__snapshot-row">
              <div>
                <span className="app-card__snapshot-label">
                  {t('candidateApplications.cv_used_label', { defaultValue: 'Profil transmis' })}:
                </span>{' '}
                <strong className="app-card__snapshot-value">{cvTypeLabel}</strong>
              </div>
              <Link to="/profile" className="app-card__profile-link">
                {t('candidateApplications.manage_profile_link', { defaultValue: 'Vezi profilul CV →' })}
              </Link>
            </div>
            {app.cover_letter?.trim() && (
              <div className="app-card__cover-letter">
                <span className="app-card__snapshot-label">
                  {t('candidateApplications.cover_letter_label', { defaultValue: 'Mesaj trimis angajatorului' })}
                </span>
                <p>{app.cover_letter}</p>
              </div>
            )}
          </section>

          {app.application_timeline?.length > 0 && (
            <section
              className="app-card__timeline"
              aria-label={t('candidateApplications.timeline', { defaultValue: 'Istoric status' })}
            >
              <h4 className="app-card__section-title">
                {t('candidateApplications.timeline', { defaultValue: 'Istoric status' })}
              </h4>
              <ol className="app-card__events">
                {app.application_timeline.map((event, index) => {
                  const isLast = index === app.application_timeline.length - 1
                  return (
                    <li
                      key={event.id}
                      className={`app-card__event ${isLast ? 'is-latest' : ''}`}
                      data-status={event.status}
                    >
                      <span className="app-card__event-dot" aria-hidden="true" />
                      <div className="app-card__event-body">
                        <div className="app-card__event-row">
                          <span className="app-card__event-label">{statusLabel(event.status)}</span>
                          <time dateTime={event.created_at}>
                            {new Date(event.created_at).toLocaleString(language, {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </time>
                        </div>
                        {isLast && event.status === 'respinsa' && app.rejection_reason && (
                          <p className="app-card__rejection">
                            <strong>
                              {t('candidateApplications.rejection_reason', { defaultValue: 'Motiv:' })}
                            </strong>{' '}
                            {app.rejection_reason}
                          </p>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ol>
            </section>
          )}

          <div className="app-card__panel-footer">
            <div className="app-card__footer-links">
              <Link to={`/job-board/${job.id}`} className="app-card__job-link">
                {t('candidateApplications.view_job', { defaultValue: 'Vezi anunțul complet' })}{' '}
                <span aria-hidden="true">↗</span>
              </Link>
              {companyId && (
                <Link to={`/companies/${companyId}`} className="app-card__secondary-link">
                  {t('candidateApplications.company_profile', { defaultValue: 'Profil companie' })}
                </Link>
              )}
              <Link
                to={`/job-board?search=${encodeURIComponent(job.title)}`}
                className="app-card__secondary-link"
              >
                {t('candidateApplications.similar_jobs', { defaultValue: 'Joburi similare' })} →
              </Link>
            </div>

            <button
              type="button"
              onClick={() => onRequestWithdraw({ app, isOngoing })}
              disabled={withdrawingId === app.id}
              className="app-card__withdraw-btn"
            >
              {withdrawingId === app.id
                ? t('candidateApplications.withdrawing', { defaultValue: 'Se procesează...' })
                : isOngoing
                  ? t('candidateApplications.withdraw', { defaultValue: 'Retrage aplicația' })
                  : t('common.delete', { defaultValue: 'Elimină din istoric' })}
            </button>
          </div>
        </div>
      )}
    </article>
  )
}

export default function CandidateApplicationsPage() {
  const { profile } = useAuth()
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [applications, setApplications] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [withdrawingId, setWithdrawingId] = useState(null)
  const [respondingInterviewId, setRespondingInterviewId] = useState(null)
  const [confirmDialog, setConfirmDialog] = useState(null)
  const [highlightedId, setHighlightedId] = useState(null)
  const [statusFilter, setStatusFilter] = useState(() => {
    const param = searchParams.get('status')
    return param && VALID_STATUS_FILTERS.has(param) ? param : 'all'
  })
  const [searchQuery, setSearchQuery] = useState('')
  const [sortOrder, setSortOrder] = useState('newest')
  const [error, setError] = useState('')
  const highlightTimerRef = useRef(null)

  useEffect(() => {
    const param = searchParams.get('status')
    if (param && VALID_STATUS_FILTERS.has(param)) {
      setStatusFilter(param)
    }
  }, [searchParams])

  const handleStatusFilterChange = (nextStatus) => {
    setStatusFilter(nextStatus)
    const nextParams = new URLSearchParams(searchParams)
    if (nextStatus === 'all') nextParams.delete('status')
    else nextParams.set('status', nextStatus)
    setSearchParams(nextParams, { replace: true })
  }

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function fetchData() {
      if (!profile?.id) return
      setLoading(true)
      setError('')
      const { data: appsData, count, error: fetchError } = await supabase
        .from('applications')
        .select(APPLICATION_SELECT, { count: 'exact' })
        .eq('candidate_id', profile.id)
        .order('created_at', { ascending: false })
        .range(0, APPLICATION_PAGE_SIZE - 1)

      if (!cancelled) {
        if (fetchError) {
          setError(fetchError.message)
        } else if (appsData) {
          setApplications(appsData.map(normalizeApplication))
          setTotalCount(typeof count === 'number' ? count : appsData.length)
          setHasMore(
            typeof count === 'number'
              ? appsData.length < count
              : appsData.length === APPLICATION_PAGE_SIZE
          )
        }
        setLoading(false)
      }
    }

    fetchData()
    return () => {
      cancelled = true
    }
  }, [profile?.id])

  const loadMoreApplications = async () => {
    if (loadingMore || !hasMore || !profile?.id) return
    setLoadingMore(true)
    setError('')
    const { data, error: moreError } = await supabase
      .from('applications')
      .select(APPLICATION_SELECT)
      .eq('candidate_id', profile.id)
      .order('created_at', { ascending: false })
      .range(applications.length, applications.length + APPLICATION_PAGE_SIZE - 1)

    if (moreError) {
      setError(moreError.message)
    } else if (data) {
      setApplications(current => {
        const updated = [...current, ...data.map(normalizeApplication)]
        setHasMore(updated.length < totalCount)
        return updated
      })
    }
    setLoadingMore(false)
  }

  const closeConfirmDialog = useCallback(() => {
    setConfirmDialog(null)
  }, [])

  const handleConfirmWithdraw = async (appId) => {
    setWithdrawingId(appId)
    setError('')
    const { data: deletedRows, error: deleteError } = await supabase
      .from('applications')
      .delete()
      .eq('id', appId)
      .eq('candidate_id', profile.id)
      .select('id')

    if (deleteError || !deletedRows?.length) {
      setError(
        deleteError?.message ||
          t('candidateApplications.withdraw_error', { defaultValue: 'Nu s-a putut retrage aplicația.' })
      )
      setWithdrawingId(null)
      setConfirmDialog(null)
      return
    }

    setApplications(prev => prev.filter(app => app.id !== appId))
    setTotalCount(prev => Math.max(0, prev - 1))
    setWithdrawingId(null)
    setConfirmDialog(null)
  }

  const handleInterviewResponse = async (interviewId, appId, newStatus) => {
    if (respondingInterviewId) return
    setRespondingInterviewId(interviewId)
    setError('')

    const { data: updatedRows, error: updateError } = await supabase
      .from('interviews')
      .update({ status: newStatus })
      .eq('id', interviewId)
      .select('id')

    if (!updateError && updatedRows?.length) {
      setApplications(apps =>
        apps.map(app =>
          app.id !== appId || !app.interviews
            ? app
            : {
                ...app,
                interviews: app.interviews.map(interview =>
                  interview.id === interviewId ? { ...interview, status: newStatus } : interview
                ),
              }
        )
      )
    } else {
      setError(
        `${t('candidateApplications.response_error', { defaultValue: 'Eroare la actualizarea interviului' })}${
          updateError?.message ? `: ${updateError.message}` : ''
        }`
      )
    }

    setRespondingInterviewId(null)
  }

  const pendingInterviewApps = useMemo(
    () => applications.filter(app => app.interviews?.some(i => i.status === 'propus' || i.status === 'acceptat')),
    [applications]
  )

  const filteredApplications = useMemo(() => {
    return applications
      .filter(app => {
        if (statusFilter === 'interviews') {
          if (!app.interviews?.some(i => i.status === 'propus' || i.status === 'acceptat')) return false
        } else if (statusFilter !== 'all' && app.status !== statusFilter) {
          return false
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase()
          const title = app.jobs?.title?.toLowerCase() || ''
          const company = app.jobs?.companies?.name?.toLowerCase() || ''
          if (!title.includes(q) && !company.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => {
        const diff = new Date(a.created_at) - new Date(b.created_at)
        return sortOrder === 'oldest' ? diff : -diff
      })
  }, [applications, statusFilter, searchQuery, sortOrder])

  const ongoingApplications = filteredApplications.filter(app => ONGOING_STATUSES.includes(app.status))
  const completedApplications = filteredApplications.filter(app => COMPLETED_STATUSES.includes(app.status))

  const interviewCount = useMemo(
    () =>
      applications.filter(app =>
        app.interviews?.some(i => i.status === 'propus' || i.status === 'acceptat')
      ).length,
    [applications]
  )

  const filterOptions = [
    { id: 'all', label: t('candidateApplications.filter_all', { defaultValue: 'Toate' }), count: applications.length },
    { id: 'noua', label: t('candidateApplications.status.noua', { defaultValue: 'Trimise' }), count: applications.filter(a => a.status === 'noua').length },
    { id: 'vizualizata', label: t('candidateApplications.status.vizualizata', { defaultValue: 'Vizualizate' }), count: applications.filter(a => a.status === 'vizualizata').length },
    { id: 'interviews', label: t('candidateApplications.filter_interviews', { defaultValue: 'Interviuri' }), count: interviewCount },
    { id: 'acceptata', label: t('candidateApplications.status.acceptata', { defaultValue: 'Acceptate' }), count: applications.filter(a => a.status === 'acceptata').length },
    { id: 'respinsa', label: t('candidateApplications.status.respinsa', { defaultValue: 'Respinse' }), count: applications.filter(a => a.status === 'respinsa').length },
    { id: 'expirata', label: t('candidateApplications.status.expirata', { defaultValue: 'Fără răspuns' }), count: applications.filter(a => a.status === 'expirata').length },
  ]

  const jumpToApplication = useCallback((appId) => {
    setStatusFilter('all')
    setSearchQuery('')
    setHighlightedId(appId)
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current)
    requestAnimationFrame(() => {
      document.getElementById(`application-card-${appId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
    })
    highlightTimerRef.current = setTimeout(() => setHighlightedId(null), 2200)
  }, [])

  useEffect(() => {
    if (loading || applications.length === 0) return
    const targetId = searchParams.get('id')
    const targetJobId = searchParams.get('job')
    if (!targetId && !targetJobId) return

    const matched = applications.find(
      app => (targetId && app.id === targetId) || (targetJobId && app.job_id === targetJobId)
    )
    if (matched) {
      jumpToApplication(matched.id)
      const nextParams = new URLSearchParams(searchParams)
      nextParams.delete('id')
      nextParams.delete('job')
      setSearchParams(nextParams, { replace: true })
    }
  }, [loading, applications, searchParams, setSearchParams, jumpToApplication])

  const renderApplication = (app) => (
    <ApplicationItem
      key={app.id}
      app={app}
      isHighlighted={highlightedId === app.id}
      withdrawingId={withdrawingId}
      respondingInterviewId={respondingInterviewId}
      onRequestWithdraw={setConfirmDialog}
      onInterviewResponse={handleInterviewResponse}
    />
  )

  if (loading) {
    return (
      <div className="dash-layout applications-layout">
        <main
          className="dash-main applications-page"
          aria-busy="true"
          aria-label={t('candidateApplications.loading', { defaultValue: 'Se încarcă aplicațiile...' })}
        >
          <div className="applications-page__header">
            <div>
              <h1>{t('candidateApplications.title')}</h1>
              <p>{t('candidateApplications.intro')}</p>
            </div>
          </div>
          <div className="applications-list">
            {[1, 2, 3, 4].map(n => (
              <div key={n} className="app-card-skeleton" aria-hidden="true" />
            ))}
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="dash-layout applications-layout">
      <main className="dash-main applications-page">
        <header className="applications-page__header">
          <div className="applications-page__heading">
            <div className="applications-page__title-row">
              <h1>{t('candidateApplications.title')}</h1>
              <span className="applications-page__total-pill">
                {totalCount}
              </span>
            </div>
            <p>{t('candidateApplications.intro')}</p>
          </div>
          <div className="applications-page__actions">
            <Link to="/job-board" className="app-btn app-btn--primary">
              <span>{t('candidateApplications.explore_jobs', { defaultValue: 'Explorează joburi' })}</span>
            </Link>
          </div>
        </header>

        {error && (
          <div className="app-alert app-alert--error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="app-alert__close"
              onClick={() => setError('')}
              aria-label={t('common.close', { defaultValue: 'Închide mesajul' })}
            >
              ×
            </button>
          </div>
        )}

        {pendingInterviewApps.length > 0 && (
          <section className="app-action-banner" aria-label="Invitații la interviu în așteptare">
            <div className="app-action-banner__content">
              <span className="app-action-banner__badge">
                {pendingInterviewApps.length}{' '}
                {pendingInterviewApps.length === 1 ? 'invitație nouă' : 'invitații noi'}
              </span>
              <p>
                {t('candidateApplications.pending_interview_banner', {
                  defaultValue: 'Ai o invitație la interviu care așteaptă confirmarea ta.',
                })}
              </p>
            </div>
            <button
              type="button"
              className="app-btn app-btn--primary"
              onClick={() => jumpToApplication(pendingInterviewApps[0].id)}
            >
              {t('candidateApplications.review_interview', { defaultValue: 'Vezi invitația' })}
            </button>
          </section>
        )}

        {applications.length > 0 && (
          <section className="applications-toolbar" aria-label="Filtrare și sortare aplicații">
            <div
              className="applications-filters"
              role="group"
              aria-label={t('candidateApplications.filter_by_status', { defaultValue: 'Filtrează după status' })}
            >
              {filterOptions.map(option => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={statusFilter === option.id}
                  className={[
                    'applications-filter-pill',
                    statusFilter === option.id ? 'is-active' : '',
                    option.count === 0 && option.id !== 'all' ? 'is-zero' : '',
                  ].filter(Boolean).join(' ')}
                  onClick={() => handleStatusFilterChange(option.id)}
                >
                  <span>{option.label}</span>
                  <span className="applications-filter-pill__count">{option.count}</span>
                </button>
              ))}
            </div>

            <div className="applications-controls">
              <div className="applications-search-wrap">
                <svg
                  className="applications-search-wrap__icon"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder={t('candidateApplications.search_placeholder', {
                    defaultValue: 'Caută rol sau companie...',
                  })}
                  className="applications-search-input"
                  aria-label={t('candidateApplications.search_placeholder', {
                    defaultValue: 'Caută rol sau companie...',
                  })}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="applications-search-wrap__clear"
                    onClick={() => setSearchQuery('')}
                    aria-label={t('common.clear_search', { defaultValue: 'Șterge căutarea' })}
                  >
                    ×
                  </button>
                )}
              </div>

              <CustomSelect
                value={sortOrder}
                onChange={e => setSortOrder(e.target.value)}
                className="custom-select--sort"
                aria-label={t('candidateApplications.sort_label', {
                  defaultValue: 'Sortează după data aplicării',
                })}
                options={[
                  {
                    value: 'newest',
                    label: t('candidateApplications.sort_applied_newest', {
                      defaultValue: 'Aplicat: Cele mai recente',
                    }),
                  },
                  {
                    value: 'oldest',
                    label: t('candidateApplications.sort_applied_oldest', {
                      defaultValue: 'Aplicat: Cele mai vechi',
                    }),
                  },
                ]}
              />
            </div>
          </section>
        )}

        <div className="sr-only" aria-live="polite">
          {t('candidateApplications.results_count', {
            count: filteredApplications.length,
            defaultValue: `${filteredApplications.length} aplicații afișate`,
          })}
        </div>

        {applications.length === 0 ? (
          <div className="applications-empty">
            <span className="applications-empty__mark" aria-hidden="true">↗</span>
            <h2>{t('candidateApplications.empty_title')}</h2>
            <p>{t('candidateApplications.empty_copy')}</p>
            <Link to="/job-board" className="app-btn app-btn--primary">
              {t('candidateApplications.browse_jobs')} <span aria-hidden="true">→</span>
            </Link>
          </div>
        ) : filteredApplications.length === 0 ? (
          <div className="applications-empty">
            <h2>
              {t('candidateApplications.no_filter_results', {
                defaultValue: 'Nicio aplicație nu corespunde filtrelor',
              })}
            </h2>
            <p>
              {t('candidateApplications.no_filter_copy', {
                defaultValue: 'Încearcă un alt cuvânt cheie sau resetează filtrele active.',
              })}
            </p>
            <button
              type="button"
              className="app-btn app-btn--secondary"
              onClick={() => {
                handleStatusFilterChange('all')
                setSearchQuery('')
              }}
            >
              {t('jobBoard.reset_filters', { defaultValue: 'Resetează filtrele' })}
            </button>
          </div>
        ) : (
          <div className="applications-groups">
            {ongoingApplications.length > 0 && (
              <section className="applications-group">
                <div className="applications-group__header">
                  <h2>{t('candidateApplications.ongoing', { defaultValue: 'În desfășurare' })}</h2>
                  <span className="applications-group__count">{ongoingApplications.length}</span>
                </div>
                <div className="applications-list">{ongoingApplications.map(renderApplication)}</div>
              </section>
            )}

            {completedApplications.length > 0 && (
              <section className="applications-group applications-group--completed">
                <div className="applications-group__header">
                  <h2>{t('candidateApplications.completed', { defaultValue: 'Finalizate' })}</h2>
                  <span className="applications-group__count">{completedApplications.length}</span>
                </div>
                <div className="applications-list">{completedApplications.map(renderApplication)}</div>
              </section>
            )}

            {hasMore && (
              <button
                type="button"
                className="app-btn app-btn--secondary applications-load-more"
                onClick={loadMoreApplications}
                disabled={loadingMore}
              >
                {loadingMore ? t('candidateApplications.loading') : t('candidateApplications.load_more')}
              </button>
            )}
          </div>
        )}

        <ConfirmActionModal
          dialogData={confirmDialog}
          isProcessing={Boolean(withdrawingId)}
          onCancel={closeConfirmDialog}
          onConfirm={handleConfirmWithdraw}
        />
      </main>
    </div>
  )
}