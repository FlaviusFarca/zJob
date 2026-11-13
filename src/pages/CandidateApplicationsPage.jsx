import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import ChatWindow from '../components/ChatWindow'
import { useTranslation } from 'react-i18next'

const APPLICATION_PAGE_SIZE = 20
const APPLICATION_SELECT = `
  id, status, created_at, rejection_reason, job_id,
  jobs(id, title, city, country, is_remote, work_mode, job_type, companies(name, owner:profiles!owner_id(id, first_name, last_name))),
  interviews(id, scheduled_at, meeting_link, message, status, created_at),
  application_timeline(id, status, created_at)
`

const STATUS_STYLES = {
  noua: { color: '#245f9e', bg: '#eaf2ff' },
  vizualizata: { color: '#286aa6', bg: '#edf5fc' },
  acceptata: { color: '#287447', bg: '#edf7ef' },
  respinsa: { color: '#a53a3a', bg: '#fcf0ef' },
}

function ApplicationItem({ app, withdrawingId, onWithdraw, onInterviewResponse }) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage?.startsWith('en') ? 'en-GB' : 'ro-RO'
  const statusLabel = status => t(`candidateApplications.status.${status}`, { defaultValue: status })
  const job = app.jobs
  if (!job) return null

  const statusInfo = { label: statusLabel(app.status), ...(STATUS_STYLES[app.status] || { color: '#475569', bg: '#f1f5f9' }) }
  const workMode = job.work_mode === 'hybrid' ? t('jobBoard.hybrid') : job.work_mode === 'remote' || job.is_remote ? t('jobBoard.remote') : t('jobBoard.on_site')
  const location = [job.city, job.country].filter(Boolean).join(', ') || (job.work_mode === 'remote' || job.is_remote ? t('jobBoard.anywhere') : t('jobBoard.location_unspecified'))

  return (
    <details className="application-card">
      <summary className="application-card__summary">
        <div className="application-card__header">
          <div className="application-card__identity">
            <h3 className="application-card__title">{job.title}</h3>
            <div className="application-card__company">{job.companies?.name}</div>
          </div>
          <span className="application-card__status" style={{ '--status-color': statusInfo.color, '--status-bg': statusInfo.bg }}>{statusInfo.label}</span>
        </div>
        <div className="application-card__summary-footer">
          <div className="application-card__meta">
            <span className="application-card__mode">{workMode}</span>
            <span>{location}</span>
            <span>{t(`jobTypes.${job.job_type}`, { defaultValue: job.job_type })}</span>
            <span>{t('candidateApplications.submitted_on', { date: new Date(app.created_at).toLocaleDateString(language) })}</span>
          </div>
          <span className="application-card__expand-label">{t('candidateApplications.details')}
            <svg className="application-card__chevron" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="m4 6 4 4 4-4" />
            </svg>
          </span>
        </div>
      </summary>

      <div className="application-card__details">
                        <Link to={`/job-board/${job.id}`} className="application-card__job-link">{t('candidateApplications.view_job')} <span aria-hidden="true">↗</span></Link>

        {app.application_timeline?.length > 0 && (
          <section className="application-card__timeline" aria-label={t('candidateApplications.timeline')}>
            <h4 className="application-card__timeline-title">{t('candidateApplications.timeline')}</h4>
            {app.application_timeline.length > 1 && <div className="application-card__timeline-line" />}
            <div className="application-card__events">
              {app.application_timeline.map((event, index) => {
                const isLast = index === app.application_timeline.length - 1
                const eventStatus = { label: statusLabel(event.status), ...(STATUS_STYLES[event.status] || { bg: '#f1f5f9', color: '#475569' }) }
                return (
                  <div key={event.id} className="application-card__event">
                    <span className="application-card__event-dot" style={{ background: isLast ? eventStatus.color : '#cbd5e1' }} />
                    <div className="application-card__event-body">
                      <div className="application-card__event-row">
                        <span style={{ color: isLast ? eventStatus.color : undefined }}>{eventStatus.label}</span>
                        <time>{new Date(event.created_at).toLocaleString(language, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
                      </div>
                      {isLast && event.status === 'respinsa' && app.rejection_reason && (
                        <p className="application-card__rejection"><strong>{t('candidateApplications.rejection_reason')}</strong> {app.rejection_reason}</p>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {['noua', 'vizualizata'].includes(app.status) && (
          <div className="application-card__actions">
            <button
              type="button"
              onClick={() => {
                if (window.confirm(t('candidateApplications.withdraw_confirm'))) onWithdraw(app.id)
              }}
              disabled={withdrawingId === app.id}
              className="application-card__withdraw"
            >
              {withdrawingId === app.id ? t('candidateApplications.withdrawing') : t('candidateApplications.withdraw')}
            </button>
          </div>
        )}

        {app.interviews?.length > 0 && (
          <div className="application-card__interviews">
            {app.interviews.map(interview => (
              <div key={interview.id} className="application-card__interview">
                <h4>{interview.status === 'propus' ? t('candidateApplications.interview_invitation') : interview.status === 'acceptat' ? t('candidateApplications.interview_scheduled') : t('candidateApplications.interview_declined')}</h4>
                <div><strong>{t('candidateApplications.date')}:</strong> {new Date(interview.scheduled_at).toLocaleString(language)}</div>
                {interview.meeting_link && <div><strong>{t('candidateApplications.location_link')}:</strong> <a href={interview.meeting_link} target="_blank" rel="noopener noreferrer">{interview.meeting_link}</a></div>}
                {interview.message && <div><strong>{t('candidateApplications.message')}:</strong> {interview.message}</div>}
                {interview.status === 'propus' && (
                  <div className="application-card__interview-actions">
                    <button type="button" onClick={() => onInterviewResponse(interview.id, app.id, 'acceptat')}>{t('candidateApplications.confirm_attendance')}</button>
                    <button type="button" onClick={() => onInterviewResponse(interview.id, app.id, 'respins')}>{t('candidateApplications.decline')}</button>
                  </div>
                )}
                {interview.status === 'propus' && <p className="application-card__interview-note">{t('candidateApplications.reschedule_hint')}</p>}
              </div>
            ))}
          </div>
        )}

        {app.status === 'acceptata' && job.companies?.owner && (
          <section className="application-card__chat">
            <h4>{t('candidateApplications.chat_with_employer')}</h4>
            <ChatWindow applicationId={app.id} otherUser={job.companies.owner} />
          </section>
        )}
      </div>
    </details>
  )
}

export default function CandidateApplicationsPage() {
  const { profile } = useAuth()
  const { t } = useTranslation()
  const [applications, setApplications] = useState([])
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [withdrawingId, setWithdrawingId] = useState(null)

  useEffect(() => {
    let cancelled = false
    async function fetchData() {
      if (!profile) return
      setLoading(true)
      const { data: appsData } = await supabase
        .from('applications')
        .select(APPLICATION_SELECT)
        .eq('candidate_id', profile.id)
        .order('created_at', { ascending: false })
        .range(0, APPLICATION_PAGE_SIZE - 1)

      if (!cancelled && appsData) {
        setApplications(appsData.map(app => ({
          ...app,
          application_timeline: (app.application_timeline || []).sort((a, b) => new Date(a.created_at) - new Date(b.created_at)),
        })))
        setHasMore(appsData.length === APPLICATION_PAGE_SIZE)
      }
      if (!cancelled) setLoading(false)
    }

    fetchData()
    return () => { cancelled = true }
  }, [profile?.id])

  const loadMoreApplications = async () => {
    if (loadingMore || !hasMore) return
    setLoadingMore(true)
    const { data, error } = await supabase
      .from('applications')
      .select(APPLICATION_SELECT)
      .eq('candidate_id', profile.id)
      .order('created_at', { ascending: false })
      .range(applications.length, applications.length + APPLICATION_PAGE_SIZE - 1)

    if (!error && data) {
      setApplications(current => [...current, ...data.map(app => ({
        ...app,
        application_timeline: (app.application_timeline || []).sort((a, b) => new Date(a.created_at) - new Date(b.created_at)),
      }))])
      setHasMore(data.length === APPLICATION_PAGE_SIZE)
    }
    setLoadingMore(false)
  }

  const handleWithdraw = async (appId) => {
    setWithdrawingId(appId)
    const { error } = await supabase.from('applications').delete().eq('id', appId)
    if (!error) setApplications(prev => prev.filter(app => app.id !== appId))
    else alert(`${t('candidateApplications.withdraw_error')}: ${error.message}`)
    setWithdrawingId(null)
  }

  const handleInterviewResponse = async (interviewId, appId, newStatus) => {
    const { error } = await supabase.from('interviews').update({ status: newStatus }).eq('id', interviewId)
    if (!error) {
      setApplications(apps => apps.map(app => app.id !== appId || !app.interviews ? app : {
        ...app,
        interviews: app.interviews.map(interview => interview.id === interviewId ? { ...interview, status: newStatus } : interview),
      }))
    } else alert(`${t('candidateApplications.response_error')}: ${error.message}`)
  }

  const ongoingApplications = applications.filter(app => ['noua', 'vizualizata'].includes(app.status))
  const completedApplications = applications.filter(app => ['acceptata', 'respinsa'].includes(app.status))
  const renderApplication = app => <ApplicationItem key={app.id} app={app} withdrawingId={withdrawingId} onWithdraw={handleWithdraw} onInterviewResponse={handleInterviewResponse} />

  if (loading) {
    return <div className="dash-layout applications-layout"><main className="dash-main applications-page"><div className="dash-loading">{t('candidateApplications.loading')}</div></main></div>
  }

  return (
    <div className="dash-layout applications-layout">
      <main className="dash-main applications-page">
        <div className="applications-page__header">
          <div>
            <h1>{t('candidateApplications.title')}</h1>
            <p>{t('candidateApplications.intro')}</p>
          </div>
            <div className="applications-page__count"><strong>{applications.length}{hasMore ? '+' : ''}</strong><span>{t('candidateApplications.loaded_count')}</span></div>
        </div>

        {applications.length === 0 ? (
          <div className="applications-empty">
            <span className="applications-empty__mark" aria-hidden="true">↗</span>
            <h2>{t('candidateApplications.empty_title')}</h2>
            <p>{t('candidateApplications.empty_copy')}</p>
            <Link to="/job-board" className="applications-empty__action">{t('candidateApplications.browse_jobs')} <span aria-hidden="true">→</span></Link>
          </div>
        ) : (
          <div className="applications-groups">
            <section className="applications-group">
              <div className="applications-group__header"><h2>{t('candidateApplications.ongoing')}</h2><span>{ongoingApplications.length}</span></div>
              {ongoingApplications.length > 0 ? (
                <div className="applications-list">{ongoingApplications.map(renderApplication)}</div>
              ) : <p className="applications-group__empty">{t('candidateApplications.no_ongoing')}</p>}
            </section>

            {completedApplications.length > 0 && (
              <section className="applications-group applications-group--completed">
                <div className="applications-group__header"><h2>{t('candidateApplications.completed')}</h2><span>{completedApplications.length}</span></div>
                <div className="applications-list">{completedApplications.map(renderApplication)}</div>
              </section>
            )}
            {hasMore && (
              <button type="button" className="jb-load-more" onClick={loadMoreApplications} disabled={loadingMore}>
                {loadingMore ? t('candidateApplications.loading') : t('candidateApplications.load_more')}
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
