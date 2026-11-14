import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import ChatWindow from '../components/ChatWindow'
import EmpLayout from '../components/emp/EmpLayout'
import EmpCard from '../components/emp/EmpCard'
import EmpEmptyState from '../components/emp/EmpEmptyState'
import EmpLoading from '../components/emp/EmpLoading'
import EmpButton from '../components/emp/EmpButton'
import EmpSectionHeader from '../components/emp/EmpSectionHeader'
import EmpStatusBadge from '../components/emp/EmpStatusBadge'
import EmpSkeleton from '../components/emp/EmpSkeleton'
import {
  EDUCATION_LEVELS,
  getCandidateMaxEducationRank,
  getEducationLevelLabel,
  getEducationRank,
  getHighestEducation,
} from '../lib/profileHelpers'

const APPLICATION_PAGE_SIZE = 10
const APPLICATION_SELECT = `
  id, candidate_id, status, created_at, cover_letter, cv_type, rejection_reason,
  profiles:candidate_id ( id, first_name, last_name, cv_url, about_me, skills, work_experience, education, languages, certifications, projects, city, country, phone, availability, preferred_work_modes, preferred_job_types, linkedin_url, github_url, portfolio_url ),
  interviews ( id, scheduled_at, meeting_link, message, status, created_at )
`

const STATUS_FILTERS = [
  { key: 'all', label: 'Toate' },
  { key: 'noua', label: 'Nouă' },
  { key: 'vizualizata', label: 'Vizualizată' },
  { key: 'acceptata', label: 'Acceptată' },
  { key: 'respinsa', label: 'Respinsă' },
]

function formatProfileMonth(value) {
  if (!value) return '?'
  const [year, month] = value.split('-').map(Number)
  if (!year || !month) return value
  return new Date(year, month - 1, 1).toLocaleDateString('ro-RO', { month: 'short', year: 'numeric' })
}

export default function EmployerApplicationsPage() {
  const { jobId } = useParams()
  const { t } = useTranslation()
  const { profile } = useAuth()
  const [job, setJob] = useState(null)
  const [applications, setApplications] = useState([])
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [rejectingId, setRejectingId] = useState(null)
  const [rejectReason, setRejectReason] = useState('')

  // Interview scheduling state (modal)
  const [schedulingAppId, setSchedulingAppId] = useState(null)
  const [interviewDate, setInterviewDate] = useState('')
  const [interviewLink, setInterviewLink] = useState('')
  const [interviewMsg, setInterviewMsg] = useState('')

  // Bulk selection
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [statusFilter, setStatusFilter] = useState('all')
  const [minEducation, setMinEducation] = useState('')
  const [sortOrder, setSortOrder] = useState('newest') // 'newest' | 'education_desc'

  useEffect(() => {
    let cancelled = false
    async function fetchData() {
      setLoading(true)
      setError('')
      try {
        const { data: jobData, error: jobError } = await supabase
          .from('jobs')
          .select('id, title')
          .eq('id', jobId)
          .single()

        if (!cancelled && !jobError) setJob(jobData)

        let query = supabase
          .from('applications')
          .select(APPLICATION_SELECT)
          .eq('job_id', jobId)
          .order('created_at', { ascending: false })
          .range(0, APPLICATION_PAGE_SIZE - 1)

        const { data: appData, error: appError } = await query

        if (!cancelled && !appError && appData) {
          setApplications(appData)
          setHasMore(appData.length === APPLICATION_PAGE_SIZE)
        }
      } catch (err) {
        setError(err.message || 'Eroare la Ã®ncÄƒrcarea aplicaÈ›iilor.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    if (profile && jobId) fetchData()
    return () => { cancelled = true }
  }, [profile?.id, jobId])

  useEffect(() => {
    setMinEducation('')
  }, [jobId])

  const loadMoreApplications = async () => {
    if (loadingMore || !hasMore) return
    setLoadingMore(true)
    try {
      const { data, error } = await supabase
        .from('applications')
        .select(APPLICATION_SELECT)
        .eq('job_id', jobId)
        .order('created_at', { ascending: false })
        .range(applications.length, applications.length + APPLICATION_PAGE_SIZE - 1)

      if (!error && data) {
        setApplications((current) => [...current, ...data])
        setHasMore(data.length === APPLICATION_PAGE_SIZE)
      }
    } catch {
      setError('Eroare la încărcarea mai multor aplicații.')
    } finally {
      setLoadingMore(false)
    }
  }

  const handleUpdateStatus = async (appId, newStatus, reason = null) => {
    const updateData = { status: newStatus }
    if (reason) updateData.rejection_reason = reason

    const { error: updError } = await supabase
      .from('applications')
      .update(updateData)
      .eq('id', appId)

    if (updError) {
      setError(updError.message || 'Eroare la actualizarea statusului.')
      return
    }

    setApplications((apps) =>
      apps.map((app) =>
        app.id === appId
          ? { ...app, status: newStatus, rejection_reason: reason || app.rejection_reason }
          : app
      )
    )
    setRejectingId(null)
    setRejectReason('')
    setError('')
  }

  const handleBulkUpdate = async (newStatus, reason = null) => {
    if (selectedIds.size === 0) return
    setError('')
    try {
      await supabase
        .from('applications')
        .update({ status: newStatus, ...(reason ? { rejection_reason: reason } : {}) })
        .in('id', Array.from(selectedIds))

      setApplications((apps) =>
        apps.map((app) =>
          selectedIds.has(app.id)
            ? { ...app, status: newStatus, rejection_reason: reason || app.rejection_reason }
            : app
        )
      )
      setSelectedIds(new Set())
    } catch (err) {
      setError(err.message || 'Eroare la actualizarea în masă.')
    }
  }

  const handleScheduleInterview = async (appId, candidateId) => {
    if (!interviewDate) {
      setError('Te rugăm să selectezi o dată și o oră.')
      return
    }
    setError('')
    try {
      const { data, error } = await supabase
        .from('interviews')
        .insert({
          application_id: appId,
          employer_id: profile.id,
          candidate_id: candidateId,
          scheduled_at: new Date(interviewDate).toISOString(),
          meeting_link: interviewLink,
          message: interviewMsg,
        })
        .select()
        .single()

      if (error) throw error

      setApplications((apps) =>
        apps.map((app) => {
          if (app.id === appId) {
            const updatedInterviews = app.interviews ? [data, ...app.interviews] : [data]
            return { ...app, interviews: updatedInterviews }
          }
          return app
        })
      )
      setSchedulingAppId(null)
      setInterviewDate('')
      setInterviewLink('')
      setInterviewMsg('')
    } catch (err) {
      setError(err.message || 'Eroare la programarea interviului.')
    }
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString('ro-RO', {
      day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
    })
  }

  const filtered = applications.filter((app) => {
    if (statusFilter === 'all') return true
    return app.status === statusFilter
  })

  const bachelorOrHigherCount = filtered.filter(
    (app) => getCandidateMaxEducationRank(app.profiles?.education) >= getEducationRank('licenta')
  ).length

  const masterOrHigherCount = filtered.filter(
    (app) => getCandidateMaxEducationRank(app.profiles?.education) >= getEducationRank('master')
  ).length

  const visibleApplications = [...filtered]
    .filter((app) => {
      if (!minEducation) return true
      return getCandidateMaxEducationRank(app.profiles?.education) >= getEducationRank(minEducation)
    })
    .sort((a, b) => {
      if (sortOrder === 'education_desc') {
        const diff =
          getCandidateMaxEducationRank(b.profiles?.education) -
          getCandidateMaxEducationRank(a.profiles?.education)
        if (diff !== 0) return diff
      }
      return new Date(b.created_at) - new Date(a.created_at)
    })

  const isAllSelected = visibleApplications.length > 0 && visibleApplications.every((app) => selectedIds.has(app.id))

  const skillPill = (skill) => (
    <span
      className="emp-app__pill"
      key={skill}
    >
      {skill}
    </span>
  )

  if (loading) {
    return (
      <EmpLayout title="Aplicații" subtitle="Se încarcă...">
        <div className="emp-apps-skeleton-wrap">
          {[0, 1, 2].map((i) => (
            <EmpSkeleton key={i} height={220} />
          ))}
        </div>
      </EmpLayout>
    )
  }

  if (error) {
    return (
      <EmpLayout title="Eroare" subtitle="Nu s-au putut încărca aplicațiile.">
        <EmpCard className="emp-apps-error-card">
          <EmpEmptyState
            title="Eroare"
            description={error}
            actionLabel="Înapoi la Joburi"
            actionTo="/dashboard/jobs"
            icon="alert"
            tone="warn"
          />
        </EmpCard>
      </EmpLayout>
    )
  }

  if (!job) return null

  return (
    <EmpLayout title={`Aplicații pentru: ${job.title}`} subtitle="Gestionează candidații pentru acest anunț de angajare.">
      {error && <div className="emp-alert emp-alert--error" role="alert">{error}</div>}

      <EmpSectionHeader
        title={`Aplicații pentru: ${job.title}`}
        action={
          <Link to="/dashboard/jobs" className="emp-btn emp-btn--outline">
            Înapoi la Joburile tale
          </Link>
        }
      />

      {/* Filters + bulk actions bar */}
      <div className="emp-apps-toolbar">
        <div className="emp-apps-toolbar__left">
          <span className="emp-apps-toolbar__label">Filtrează după status:</span>
          <div className="emp-apps-filter-group">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.key}
                className={`emp-chip${statusFilter === f.key ? ' emp-chip--active' : ''}`}
                onClick={() => setStatusFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length > 0 && (
          <div className="emp-apps-toolbar__right">
            {selectedIds.size > 0 ? (
              <div className="emp-apps-bulk">
                <span className="emp-apps-bulk__count">{selectedIds.size} selectate</span>
                <EmpButton variant="outline" onClick={() => setSelectedIds(new Set())}>
                  Deselectează toate
                </EmpButton>
                <EmpButton variant="danger" onClick={() => handleBulkUpdate('respinsa')}>
                  Respinge în masă
                </EmpButton>
                <EmpButton variant="primary" onClick={() => handleBulkUpdate('acceptata')}>
                  Acceptă în masă
                </EmpButton>
              </div>
            ) : (
              <span className="emp-apps-toolbar__count">
                {visibleApplications.length} aplicație{visibleApplications.length !== 1 ? 'i' : ''}
              </span>
            )}
          </div>
        )}
      </div>

      {filtered.length > 0 && (
        <div className="employer-edu-toolbar">
          <div className="employer-edu-stats">
            <button
              type="button"
              className={`employer-edu-pill ${minEducation === '' ? 'employer-edu-pill--active' : ''}`}
              onClick={() => setMinEducation('')}
            >
              {t('employerApplications.all_applicants', { defaultValue: 'Toți aplicanții' })} ({filtered.length})
            </button>
            <button
              type="button"
              className={`employer-edu-pill ${minEducation === 'licenta' ? 'employer-edu-pill--active' : ''}`}
              onClick={() => setMinEducation(minEducation === 'licenta' ? '' : 'licenta')}
            >
              {t('employerApplications.bachelor_plus', { defaultValue: 'Licență+' })} ({bachelorOrHigherCount})
            </button>
            <button
              type="button"
              className={`employer-edu-pill ${minEducation === 'master' ? 'employer-edu-pill--active' : ''}`}
              onClick={() => setMinEducation(minEducation === 'master' ? '' : 'master')}
            >
              {t('employerApplications.master_plus', { defaultValue: 'Master+' })} ({masterOrHigherCount})
            </button>
          </div>

          <div className="employer-edu-controls">
            <select
              className="profile-input"
              value={minEducation}
              onChange={(e) => setMinEducation(e.target.value)}
              aria-label={t('employerApplications.min_education_label', { defaultValue: 'Nivel minim studii' })}
            >
              <option value="">{t('employerApplications.filter_edu_all', { defaultValue: 'Nivel studii: Oricare' })}</option>
              {EDUCATION_LEVELS.filter((lvl) => lvl.rank > 0).map((lvl) => (
                <option key={lvl.value} value={lvl.value}>
                  {t('employerApplications.min_edu_option', {
                    level: t(lvl.key, { defaultValue: lvl.fallback }),
                    defaultValue: `Minim: ${t(lvl.key, { defaultValue: lvl.fallback })}`,
                  })}
                </option>
              ))}
            </select>

            <select
              className="profile-input"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              aria-label={t('employerApplications.sort_label', { defaultValue: 'Sortare aplicanți' })}
            >
              <option value="newest">{t('employerApplications.sort_newest', { defaultValue: 'Cele mai noi aplicații' })}</option>
              <option value="education_desc">{t('employerApplications.sort_education', { defaultValue: 'Nivel studii (descrescător)' })}</option>
            </select>
          </div>
        </div>
      )}

      {visibleApplications.length === 0 ? (
        <EmpCard className="emp-apps-empty-card">
          <EmpEmptyState
            title="Nu există aplicații"
            description={
              statusFilter === 'all'
                ? 'Nu există nicio aplicare pentru acest job momentan.'
                : `Nu există aplicații cu statusul "${STATUS_FILTERS.find((f) => f.key === statusFilter)?.label}".`
            }
            actionLabel="Înapoi la Joburi"
            actionTo="/dashboard/jobs"
            icon="applications"
            tone="muted"
          />
        </EmpCard>
      ) : (
        <div className="emp-apps-list">
          {visibleApplications.map((app) => {
            const highestEdu = getHighestEducation(app.profiles?.education)
            const highestEduLabel = highestEdu ? getEducationLevelLabel(highestEdu.level, t) : ''
            return (
            <EmpCard key={app.id} className="emp-app-card">
              <div className="emp-app__header">
                <div className="emp-app__select">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(app.id)}
                    onChange={() => {
                      const next = new Set(selectedIds)
                      if (next.has(app.id)) next.delete(app.id)
                      else next.add(app.id)
                      setSelectedIds(next)
                    }}
                  />
                </div>
                <div className="emp-app__info">
                  <div className="emp-app__name">
                    {app.profiles?.first_name} {app.profiles?.last_name}
                    {highestEduLabel && (
                      <span className="edu-level-badge" title={highestEdu?.degree || highestEdu?.school || ''} style={{ marginLeft: '8px' }}>
                        {highestEduLabel}
                      </span>
                    )}
                  </div>
                  <div className="emp-app__applied">
                    Aplicat la: {formatDate(app.created_at)}
                  </div>
                </div>
                <EmpStatusBadge
                  status={app.status === 'noua' ? 'pending' : app.status === 'acceptata' ? 'verified' : app.status === 'respinsa' ? 'rejected' : 'suspended'}
                  label={app.status}
                  size="sm"
                />
              </div>

              {app.cover_letter && (
                <div className="emp-app__cover">
                  <strong>Mesajul candidatului:</strong>
                  <p className="emp-app__cover-text">{app.cover_letter}</p>
                </div>
              )}

              {app.cv_type !== 'pdf' && app.profiles?.about_me && (
                <div className="emp-app__about">
                  <strong>Despre candidat:</strong> {app.profiles.about_me}
                </div>
              )}

              {app.cv_type !== 'pdf' && (() => {
                const p = app.profiles || {}
                const location = [p.city, p.country].filter(Boolean).join(', ')
                const availabilityLabels = {
                  imediat: 'Disponibil imediat',
                  '2_saptamani': 'Preaviz 2 săptămâni',
                  '30_zile': 'Preaviz 30 zile',
                  explorez: 'Deschis la oferte',
                }
                const workModeLabels = { remote: 'Remote', hybrid: 'Hybrid', 'on-site': 'La birou' }
                const prefs = [
                  ...(p.preferred_work_modes || []).map((m) => workModeLabels[m] || m),
                  ...(p.preferred_job_types || []),
                ]
                const hasInfo = location || p.phone || p.availability || prefs.length || p.linkedin_url || p.github_url || p.portfolio_url
                if (!hasInfo) return null
                return (
                  <div className="emp-app__section emp-app__contact">
                    <div className="emp-app__section-title">Informații de contact & preferințe</div>
                    <div className="emp-app__contact-grid">
                      {location && <div><strong>Locație:</strong> {location}</div>}
                      {p.phone && <div><strong>Telefon:</strong> <a href={`tel:${p.phone}`}>{p.phone}</a></div>}
                      {p.availability && <div><strong>Disponibilitate:</strong> {availabilityLabels[p.availability] || p.availability}</div>}
                      {prefs.length > 0 && (
                        <div className="emp-app__pills" style={{ marginTop: '6px' }}>
                          {prefs.map((label) => <span className="emp-app__pill" key={label}>{label}</span>)}
                        </div>
                      )}
                    </div>
                    {(p.linkedin_url || p.github_url || p.portfolio_url) && (
                      <div className="emp-app__pills" style={{ marginTop: '8px' }}>
                        {p.linkedin_url && <a href={p.linkedin_url} target="_blank" rel="noopener noreferrer" className="emp-app__pill emp-app__proj-link">LinkedIn</a>}
                        {p.github_url && <a href={p.github_url} target="_blank" rel="noopener noreferrer" className="emp-app__pill emp-app__proj-link">GitHub</a>}
                        {p.portfolio_url && <a href={p.portfolio_url} target="_blank" rel="noopener noreferrer" className="emp-app__pill emp-app__proj-link">Portofoliu</a>}
                      </div>
                    )}
                  </div>
                )
              })()}

              {app.cv_type !== 'pdf' && app.profiles?.skills && app.profiles.skills.length > 0 && (
                <div className="emp-app__section">
                  <div className="emp-app__section-title">Abilități</div>
                  <div className="emp-app__pills">
                    {app.profiles.skills.map(skillPill)}
                  </div>
                </div>
              )}

              {app.cv_type !== 'pdf' && app.profiles?.languages && app.profiles.languages.length > 0 && (
                <div className="emp-app__section">
                  <div className="emp-app__section-title">Limbi străine</div>
                  <div className="emp-app__pills">
                    {app.profiles.languages.map((lang, idx) => (
                      <span className="emp-app__pill" key={idx}>
                        {lang.language} - {lang.level}
                        {lang.certificate_url && (
                          <a href={lang.certificate_url} target="_blank" rel="noopener noreferrer" className="emp-app__cert-link">
                            Certificat
                          </a>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {app.cv_type !== 'pdf' && app.profiles?.work_experience && app.profiles.work_experience.length > 0 && (
                <div className="emp-app__section">
                  <div className="emp-app__section-title">Experiență Profesională</div>
                  <div className="emp-app__experience-list">
                    {app.profiles.work_experience.map((work, idx) => (
                      <div key={idx} className="emp-app__experience-item">
                        <div className="emp-app__exp-role">{work.role}</div>
                        <div className="emp-app__exp-company">
                          {work.company} | {formatProfileMonth(work.start_date)} -{' '}
                          {work.is_current === true ||
                          (work.is_current === undefined && !work.end_date)
                            ? 'Prezent'
                            : formatProfileMonth(work.end_date)}
                        </div>
                        {work.description && (
                          <div className="emp-app__exp-desc">{work.description}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {app.cv_type !== 'pdf' && app.profiles?.education && app.profiles.education.length > 0 && (
                <div className="emp-app__section">
                  <div className="emp-app__section-title">EducaÈ›ie</div>
                  <div className="emp-app__education-list">
                    {app.profiles.education.map((edu, idx) => {
                      const levelLabel = getEducationLevelLabel(edu.level, t)
                      return (
                        <div key={idx} className="emp-app__education-item">
                          <div className="emp-app__edu-degree">
                            {edu.degree || edu.school}
                            {levelLabel && <span className="edu-level-badge" style={{ marginLeft: '8px' }}>{levelLabel}</span>}
                          </div>
                          <div className="emp-app__edu-school">
                            {[edu.degree ? edu.school : '', `${edu.start_year || '?'} - ${edu.end_year || '?'}`].filter(Boolean).join(' | ')}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {app.cv_type !== 'pdf' && app.profiles?.certifications && app.profiles.certifications.length > 0 && (
                <div className="emp-app__section">
                  <div className="emp-app__section-title">Certificări</div>
                  <div className="emp-app__cert-list">
                    {app.profiles.certifications.map((cert, idx) => (
                      <div key={idx} className="emp-app__cert-item">
                        <div className="emp-app__cert-name">{cert.name}</div>
                        <div className="emp-app__cert-issuer">
                          {cert.issuer} | {cert.year || '?'}
                          {cert.certificate_url && (
                            <a href={cert.certificate_url} target="_blank" rel="noopener noreferrer" className="emp-app__cert-link">
                              Vezi certificatul
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {app.cv_type !== 'pdf' && app.profiles?.projects && app.profiles.projects.length > 0 && (
                <div className="emp-app__section">
                  <div className="emp-app__section-title">Proiecte Personale</div>
                  <div className="emp-app__project-list">
                    {app.profiles.projects.map((proj, idx) => (
                      <div key={idx} className="emp-app__project-item">
                        <div className="emp-app__proj-title">{proj.title}</div>
                        {(proj.start_date || proj.end_date || proj.is_ongoing) && (
                          <div className="emp-app__proj-date">
                            {formatProfileMonth(proj.start_date)} -{' '}
                            {proj.is_ongoing ? 'În desfășurare' : formatProfileMonth(proj.end_date)}
                          </div>
                        )}
                        {proj.technologies && (
                          <div className="emp-app__proj-tech">{proj.technologies}</div>
                        )}
                        {proj.link && (
                          <a href={proj.link} target="_blank" rel="noopener noreferrer" className="emp-app__proj-link">
                            {proj.link}
                          </a>
                        )}
                        {proj.description && (
                          <div className="emp-app__proj-desc">{proj.description}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Applications use digital profile only; legacy PDF download removed */}

              <div className="emp-app__actions">
                {/* Status actions */}
                <div className="emp-app__status-actions">
                  {rejectingId === app.id ? (
                    <div className="emp-app__reject-form">
                      <label className="emp-app__reject-label">
                        Motiv de respingere (opțional — candidatul îl va vedea):
                      </label>
                      <textarea
                        className="emp-app__reject-textarea"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        rows={3}
                        placeholder="Ex: Poziția a fost ocupată intern, Nu corespunde nivelului de experiență cerut..."
                      />
                      <div className="emp-app__reject-actions">
                        <EmpButton variant="danger" onClick={() => handleUpdateStatus(app.id, 'respinsa', rejectReason || null)}>
                          Confirmă Respingerea
                        </EmpButton>
                        <EmpButton variant="ghost" onClick={() => { setRejectingId(null); setRejectReason('') }}>
                          Anulează
                        </EmpButton>
                      </div>
                    </div>
                  ) : (
                    <div className="emp-app__status-buttons">
                      <EmpButton variant="ghost" onClick={() => handleUpdateStatus(app.id, 'vizualizata')}>
                        Marchează Vizualizată
                      </EmpButton>
                      <EmpButton variant="primary" onClick={() => handleUpdateStatus(app.id, 'acceptata')}>
                        Acceptă Candidat
                      </EmpButton>
                      <EmpButton variant="danger" onClick={() => setRejectingId(app.id)}>
                        Respinge
                      </EmpButton>
                      {app.status === 'acceptata' && (
                        <EmpButton variant="outline" onClick={() => setSchedulingAppId(app.id)}>
                          🗓️ Programează Interviu
                        </EmpButton>
                      )}
                    </div>
                  )}
                </div>

                {/* Interview scheduling modal (inline card) */}
                {schedulingAppId === app.id && (
                  <EmpCard className="emp-app__schedule-card">
                    <div className="emp-app__schedule">
                      <h3 className="emp-app__schedule-title">Programează un interviu</h3>
                      <div className="emp-app__schedule-fields">
                        <div className="emp-app__field">
                          <label className="emp-app__field-label">Dată și Oră *</label>
                          <input
                            type="datetime-local"
                            value={interviewDate}
                            onChange={(e) => setInterviewDate(e.target.value)}
                            className="emp-app__field-input"
                          />
                        </div>
                        <div className="emp-app__field">
                          <label className="emp-app__field-label">Locație / Link (Meet/Zoom)</label>
                          <input
                            type="text"
                            placeholder="https://meet.google.com/..."
                            value={interviewLink}
                            onChange={(e) => setInterviewLink(e.target.value)}
                            className="emp-app__field-input"
                          />
                        </div>
                        <div className="emp-app__field">
                          <label className="emp-app__field-label">Mesaj Opțional</label>
                          <textarea
                            rows={3}
                            value={interviewMsg}
                            onChange={(e) => setInterviewMsg(e.target.value)}
                            placeholder="Te invit la un scurt interviu video..."
                            className="emp-app__field-textarea"
                          />
                        </div>
                      </div>
                      <div className="emp-app__schedule-actions">
                        <EmpButton variant="primary" onClick={() => handleScheduleInterview(app.id, app.candidate_id)}>
                          Trimite Invitația
                        </EmpButton>
                        <EmpButton variant="ghost" onClick={() => { setSchedulingAppId(null); setInterviewDate(''); setInterviewLink(''); setInterviewMsg('') }}>
                          Anulează
                        </EmpButton>
                      </div>
                    </div>
                  </EmpCard>
                )}

                {/* Active interviews */}
                {app.interviews && app.interviews.length > 0 && (
                  <div className="emp-app__interviews">
                    <div className="emp-app__section-title">Interviuri</div>
                    {app.interviews.map((int) => (
                      <div key={int.id} className="emp-app__interview-item">
                        <div className="emp-app__interview-header">
                          <strong>Interviu: {formatDate(int.scheduled_at)}</strong>
                          <span className={`emp-app__interview-status ${int.status}`}>{int.status}</span>
                        </div>
                        {int.meeting_link && (
                          <div className="emp-app__interview-link">
                            <strong>Link:</strong> <a href={int.meeting_link} target="_blank" rel="noopener noreferrer">{int.meeting_link}</a>
                          </div>
                        )}
                        {int.message && (
                          <div className="emp-app__interview-message"><strong>Mesaj:</strong> {int.message}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {app.status === 'acceptata' && app.profiles && (
                  <div className="emp-app__chat">
                    <h3 className="emp-app__chat-title">Chat cu candidatul</h3>
                    <ChatWindow applicationId={app.id} otherUser={app.profiles} />
                  </div>
                )}
              </div>
            </EmpCard>
            )
          })}
          {hasMore && (
            <div className="emp-apps-load-more">
              <EmpButton
                variant="outline"
                onClick={loadMoreApplications}
                disabled={loadingMore}
              >
                {loadingMore ? 'Se Ã®ncarcÄƒ...' : 'ÃŽncarcÄƒ mai multe aplicaÈ›ii'}
              </EmpButton>
            </div>
          )}
        </div>
      )}
    </EmpLayout>
  )
}
