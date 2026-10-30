import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import ChatWindow from '../components/ChatWindow'

const STATUS_LABELS = {
  noua: { label: 'Trimisă', color: '#245f9e', bg: '#eaf2ff' },
  vizualizata: { label: 'Văzută de angajator', color: '#286aa6', bg: '#edf5fc' },
  acceptata: { label: 'Acceptată', color: '#287447', bg: '#edf7ef' },
  respinsa: { label: 'Respinsă', color: '#a53a3a', bg: '#fcf0ef' },
}

function ApplicationItem({ app, withdrawingId, onWithdraw, onInterviewResponse }) {
  const job = app.jobs
  if (!job) return null

  const statusInfo = STATUS_LABELS[app.status] || { label: app.status, color: '#475569', bg: '#f1f5f9' }
  const workMode = job.work_mode === 'hybrid' ? 'Hybrid' : job.work_mode === 'remote' || job.is_remote ? 'Remote' : 'On-site'
  const location = [job.city, job.country].filter(Boolean).join(', ') || (workMode === 'Remote' ? 'Oriunde' : 'Locație nespecificată')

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
            <span>{job.job_type}</span>
            <span>Trimisă la {new Date(app.created_at).toLocaleDateString('ro-RO')}</span>
          </div>
          <span className="application-card__expand-label">Detalii
            <svg className="application-card__chevron" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="m4 6 4 4 4-4" />
            </svg>
          </span>
        </div>
      </summary>

      <div className="application-card__details">
        <Link to={`/jobs/${job.id}`} className="application-card__job-link">Vezi anunțul <span aria-hidden="true">↗</span></Link>

        {app.application_timeline?.length > 0 && (
          <section className="application-card__timeline" aria-label="Istoricul aplicației">
            <h4 className="application-card__timeline-title">Istoricul aplicației</h4>
            {app.application_timeline.length > 1 && <div className="application-card__timeline-line" />}
            <div className="application-card__events">
              {app.application_timeline.map((event, index) => {
                const isLast = index === app.application_timeline.length - 1
                const eventStatus = STATUS_LABELS[event.status] || { label: event.status, bg: '#f1f5f9', color: '#475569' }
                return (
                  <div key={event.id} className="application-card__event">
                    <span className="application-card__event-dot" style={{ background: isLast ? eventStatus.color : '#cbd5e1' }} />
                    <div className="application-card__event-body">
                      <div className="application-card__event-row">
                        <span style={{ color: isLast ? eventStatus.color : undefined }}>{eventStatus.label}</span>
                        <time>{new Date(event.created_at).toLocaleString('ro-RO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
                      </div>
                      {isLast && event.status === 'respinsa' && app.rejection_reason && (
                        <p className="application-card__rejection"><strong>Motivul angajatorului:</strong> {app.rejection_reason}</p>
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
                if (window.confirm('Ești sigur că vrei să retragi această aplicație? Acțiunea este ireversibilă.')) onWithdraw(app.id)
              }}
              disabled={withdrawingId === app.id}
              className="application-card__withdraw"
            >
              {withdrawingId === app.id ? 'Se retrage...' : 'Retrage aplicația'}
            </button>
          </div>
        )}

        {app.interviews?.length > 0 && (
          <div className="application-card__interviews">
            {app.interviews.map(interview => (
              <div key={interview.id} className="application-card__interview">
                <h4>{interview.status === 'propus' ? 'Invitație la interviu' : interview.status === 'acceptat' ? 'Interviu programat' : 'Interviu respins'}</h4>
                <div><strong>Dată:</strong> {new Date(interview.scheduled_at).toLocaleString('ro-RO')}</div>
                {interview.meeting_link && <div><strong>Locație/Link:</strong> <a href={interview.meeting_link} target="_blank" rel="noopener noreferrer">{interview.meeting_link}</a></div>}
                {interview.message && <div><strong>Mesaj:</strong> {interview.message}</div>}
                {interview.status === 'propus' && (
                  <div className="application-card__interview-actions">
                    <button type="button" onClick={() => onInterviewResponse(interview.id, app.id, 'acceptat')}>Confirmă prezența</button>
                    <button type="button" onClick={() => onInterviewResponse(interview.id, app.id, 'respins')}>Refuză</button>
                  </div>
                )}
                {interview.status === 'propus' && <p className="application-card__interview-note">Dacă ai nevoie de altă oră, poți propune una în chat cu angajatorul.</p>}
              </div>
            ))}
          </div>
        )}

        {app.status === 'acceptata' && job.companies?.owner && (
          <section className="application-card__chat">
            <h4>Discută cu angajatorul</h4>
            <ChatWindow applicationId={app.id} otherUser={job.companies.owner} />
          </section>
        )}
      </div>
    </details>
  )
}

export default function CandidateApplicationsPage() {
  const { profile } = useAuth()
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [withdrawingId, setWithdrawingId] = useState(null)

  useEffect(() => {
    async function fetchData() {
      if (!profile) return
      setLoading(true)
      const { data: appsData } = await supabase
        .from('applications')
        .select('*, jobs(*, companies(*, owner:profiles!owner_id(id, first_name, last_name))), interviews(id, scheduled_at, meeting_link, message, status, created_at), application_timeline(*)')
        .eq('candidate_id', profile.id)
        .order('created_at', { ascending: false })

      if (appsData) {
        setApplications(appsData.map(app => ({
          ...app,
          application_timeline: (app.application_timeline || []).sort((a, b) => new Date(a.created_at) - new Date(b.created_at)),
        })))
      }
      setLoading(false)
    }

    fetchData()
  }, [profile?.id])

  const handleWithdraw = async (appId) => {
    setWithdrawingId(appId)
    const { error } = await supabase.from('applications').delete().eq('id', appId)
    if (!error) setApplications(prev => prev.filter(app => app.id !== appId))
    else alert('Eroare la retragerea aplicației: ' + error.message)
    setWithdrawingId(null)
  }

  const handleInterviewResponse = async (interviewId, appId, newStatus) => {
    const { error } = await supabase.from('interviews').update({ status: newStatus }).eq('id', interviewId)
    if (!error) {
      setApplications(apps => apps.map(app => app.id !== appId || !app.interviews ? app : {
        ...app,
        interviews: app.interviews.map(interview => interview.id === interviewId ? { ...interview, status: newStatus } : interview),
      }))
    } else alert('Eroare la trimiterea răspunsului: ' + error.message)
  }

  const ongoingApplications = applications.filter(app => ['noua', 'vizualizata'].includes(app.status))
  const completedApplications = applications.filter(app => ['acceptata', 'respinsa'].includes(app.status))
  const renderApplication = app => <ApplicationItem key={app.id} app={app} withdrawingId={withdrawingId} onWithdraw={handleWithdraw} onInterviewResponse={handleInterviewResponse} />

  if (loading) {
    return <div className="dash-layout applications-layout"><main className="dash-main applications-page"><div className="dash-loading">Se încarcă...</div></main></div>
  }

  return (
    <div className="dash-layout applications-layout">
      <main className="dash-main applications-page">
        <div className="applications-page__header">
          <div>
            <h1>Aplicațiile mele</h1>
            <p>Urmărește statusul și noutățile pentru joburile la care ai aplicat.</p>
          </div>
          <div className="applications-page__count"><strong>{applications.length}</strong><span>aplicații trimise</span></div>
        </div>

        {applications.length === 0 ? (
          <div className="applications-empty">
            <span className="applications-empty__mark" aria-hidden="true">↗</span>
            <h2>Aplicațiile tale vor apărea aici</h2>
            <p>Începe prin a explora ofertele de joburi.</p>
            <Link to="/jobs" className="applications-empty__action">Explorează joburile <span aria-hidden="true">→</span></Link>
          </div>
        ) : (
          <div className="applications-groups">
            <section className="applications-group">
              <div className="applications-group__header"><h2>În desfășurare</h2><span>{ongoingApplications.length}</span></div>
              {ongoingApplications.length > 0 ? (
                <div className="applications-list">{ongoingApplications.map(renderApplication)}</div>
              ) : <p className="applications-group__empty">Nu ai aplicații în desfășurare.</p>}
            </section>

            {completedApplications.length > 0 && (
              <section className="applications-group applications-group--completed">
                <div className="applications-group__header"><h2>Încheiate</h2><span>{completedApplications.length}</span></div>
                <div className="applications-list">{completedApplications.map(renderApplication)}</div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
