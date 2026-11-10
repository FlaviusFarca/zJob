import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import ChatWindow from '../components/ChatWindow'

const APPLICATION_PAGE_SIZE = 10
const APPLICATION_SELECT = `
  id, candidate_id, status, created_at, cover_letter, cv_type, rejection_reason,
  profiles:candidate_id ( id, first_name, last_name, cv_url, about_me, skills, work_experience, education, languages, certifications, projects ),
  interviews ( id, scheduled_at, meeting_link, message, status, created_at )
`

function formatProfileMonth(value) {
  if (!value) return '?'
  const [year, month] = value.split('-').map(Number)
  if (!year || !month) return value
  return new Date(year, month - 1, 1).toLocaleDateString('ro-RO', { month: 'short', year: 'numeric' })
}

export default function EmployerApplicationsPage() {
  const { jobId } = useParams()
  const { profile } = useAuth()
  const [job, setJob] = useState(null)
  const [applications, setApplications] = useState([])
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [rejectingId, setRejectingId] = useState(null) // id aplicatie in curs de respingere
  const [rejectReason, setRejectReason] = useState('')
  
  // Interview scheduling state
  const [schedulingAppId, setSchedulingAppId] = useState(null)
  const [interviewDate, setInterviewDate] = useState('')
  const [interviewLink, setInterviewLink] = useState('')
  const [interviewMsg, setInterviewMsg] = useState('')

  useEffect(() => {
    let cancelled = false
    async function fetchData() {
      // 1. Fetch Job info
      const { data: jobData, error: jobError } = await supabase
        .from('jobs')
        .select('id, title')
        .eq('id', jobId)
        .single()

      if (!cancelled && !jobError) setJob(jobData)

      // 2. Fetch Applications with candidate profile info
      const { data: appData, error: appError } = await supabase
        .from('applications')
        .select(APPLICATION_SELECT)
        .eq('job_id', jobId)
        .order('created_at', { ascending: false })
        .range(0, APPLICATION_PAGE_SIZE - 1)

      if (!cancelled && !appError && appData) {
        setApplications(appData)
        setHasMore(appData.length === APPLICATION_PAGE_SIZE)
      }
      if (!cancelled) setLoading(false)
    }

    if (profile && jobId) fetchData()
    return () => { cancelled = true }
  }, [profile?.id, jobId])

  const loadMoreApplications = async () => {
    if (loadingMore || !hasMore) return
    setLoadingMore(true)
    const { data, error } = await supabase
      .from('applications')
      .select(APPLICATION_SELECT)
      .eq('job_id', jobId)
      .order('created_at', { ascending: false })
      .range(applications.length, applications.length + APPLICATION_PAGE_SIZE - 1)

    if (!error && data) {
      setApplications(current => [...current, ...data])
      setHasMore(data.length === APPLICATION_PAGE_SIZE)
    }
    setLoadingMore(false)
  }

  const handleUpdateStatus = async (appId, newStatus, reason = null) => {
    const updateData = { status: newStatus }
    if (reason) updateData.rejection_reason = reason

    const { error } = await supabase
      .from('applications')
      .update(updateData)
      .eq('id', appId)

    if (!error) {
      setApplications(apps => apps.map(app =>
        app.id === appId ? { ...app, status: newStatus, rejection_reason: reason || app.rejection_reason } : app
      ))
      setRejectingId(null)
      setRejectReason('')
    } else {
      alert('Eroare la actualizarea statusului: ' + error.message)
    }
  }

  const handleScheduleInterview = async (appId, candidateId) => {
    if (!interviewDate) {
      alert('Te rugăm să selectezi o dată și o oră.')
      return
    }

    const { data, error } = await supabase
      .from('interviews')
      .insert({
        application_id: appId,
        employer_id: profile.id,
        candidate_id: candidateId,
        scheduled_at: new Date(interviewDate).toISOString(),
        meeting_link: interviewLink,
        message: interviewMsg
      })
      .select()
      .single()

    if (!error && data) {
      setApplications(apps => apps.map(app => {
        if (app.id === appId) {
          const updatedInterviews = app.interviews ? [data, ...app.interviews] : [data]
          return { ...app, interviews: updatedInterviews }
        }
        return app
      }))
      setSchedulingAppId(null)
      setInterviewDate('')
      setInterviewLink('')
      setInterviewMsg('')
    } else {
      alert('Eroare la programarea interviului: ' + error?.message)
    }
  }

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('ro-RO', {
      day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'
    })
  }

  if (loading) return <div className="dash-loading">Se încarcă aplicațiile...</div>

  return (
    <div className="dash-layout">
      <div className="dash-main">
        <Link to="/dashboard/jobs" className="dash-header-btn">Înapoi la Joburile tale</Link>
        
        <h1 className="dash-title">Aplicații pentru: {job?.title}</h1>

        {applications.length === 0 ? (
          <div className="dash-cta">
            <p>Nu există nicio aplicație pentru acest job momentan.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '16px' }}>
            {applications.map(app => (
              <div key={app.id} style={{ background: '#fff', borderRadius: '12px', padding: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                  <div>
                    <h3 style={{ margin: '0 0 4px', fontSize: '18px' }}>
                      {app.profiles?.first_name} {app.profiles?.last_name}
                    </h3>
                    <div style={{ color: '#64748b', fontSize: '13px' }}>
                      Aplicat la: {formatDate(app.created_at)}
                    </div>
                  </div>
                  <div>
                    <span className={`status-badge status-badge--${app.status === 'noua' ? 'pending' : app.status === 'acceptata' ? 'verified' : app.status === 'respinsa' ? 'rejected' : 'suspended'}`}>
                      {app.status}
                    </span>
                  </div>
                </div>

                {app.cover_letter && (
                  <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', fontSize: '14px', lineHeight: '1.6', color: '#334155', marginBottom: '16px' }}>
                    <strong>Mesajul candidatului:</strong><br />
                    {app.cover_letter}
                  </div>
                )}
                
                {app.cv_type !== 'pdf' && app.profiles?.about_me && (
                  <div style={{ fontSize: '13px', color: '#64748b', marginBottom: '12px' }}>
                    <strong>Despre candidat:</strong> {app.profiles.about_me}
                  </div>
                )}

                {app.cv_type !== 'pdf' && app.profiles?.skills && app.profiles.skills.length > 0 && (
                  <div style={{ marginBottom: '16px' }}>
                    <strong style={{ display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '8px' }}>Abilități:</strong>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {app.profiles.skills.map(skill => (
                        <span key={skill} style={{ padding: '4px 10px', background: '#e2e8f0', color: '#334155', borderRadius: '12px', fontSize: '12px', fontWeight: 500 }}>
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {app.cv_type !== 'pdf' && app.profiles?.languages && app.profiles.languages.length > 0 && (
                  <div style={{ marginBottom: '16px' }}>
                    <strong style={{ display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '8px' }}>Limbi străine:</strong>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {app.profiles.languages.map((lang, idx) => (
                        <span key={idx} style={{ padding: '4px 10px', background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#334155', borderRadius: '12px', fontSize: '12px', fontWeight: 500 }}>
                          {lang.language} - <span style={{ color: '#64748b' }}>{lang.level}</span>
                          {lang.certificate_url && <a href={lang.certificate_url} target="_blank" rel="noopener noreferrer" style={{ marginLeft: '8px', color: '#087c59' }}>Certificat</a>}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {app.cv_type !== 'pdf' && app.profiles?.work_experience && app.profiles.work_experience.length > 0 && (
                  <div style={{ marginBottom: '24px' }}>
                    <strong style={{ display: 'block', fontSize: '14px', color: '#334155', marginBottom: '12px', borderBottom: '1px solid #e2e8f0', paddingBottom: '4px' }}>Experiență Profesională</strong>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      {app.profiles.work_experience.map((work, idx) => (
                        <div key={idx} style={{ paddingLeft: '12px', borderLeft: '2px solid #cbd5e1' }}>
                          <div style={{ fontWeight: 600, fontSize: '14px', color: '#0f172a' }}>{work.role}</div>
                          <div style={{ fontSize: '13px', color: '#475569', marginBottom: '4px' }}>{work.company} | {formatProfileMonth(work.start_date)} - {(work.is_current === true || (work.is_current === undefined && !work.end_date)) ? 'Prezent' : formatProfileMonth(work.end_date)}</div>
                          {work.description && <div style={{ fontSize: '13px', color: '#64748b', whiteSpace: 'pre-wrap' }}>{work.description}</div>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {app.cv_type !== 'pdf' && app.profiles?.education && app.profiles.education.length > 0 && (
                  <div style={{ marginBottom: '24px' }}>
                    <strong style={{ display: 'block', fontSize: '14px', color: '#334155', marginBottom: '12px', borderBottom: '1px solid #e2e8f0', paddingBottom: '4px' }}>Educație</strong>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      {app.profiles.education.map((edu, idx) => (
                        <div key={idx} style={{ paddingLeft: '12px', borderLeft: '2px solid #cbd5e1' }}>
                          <div style={{ fontWeight: 600, fontSize: '14px', color: '#0f172a' }}>{edu.degree}</div>
                          <div style={{ fontSize: '13px', color: '#475569' }}>{edu.school} | {edu.start_year || '?'} - {edu.end_year || '?'}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {app.cv_type !== 'pdf' && app.profiles?.certifications && app.profiles.certifications.length > 0 && (
                  <div style={{ marginBottom: '24px' }}>
                    <strong style={{ display: 'block', fontSize: '14px', color: '#334155', marginBottom: '12px', borderBottom: '1px solid #e2e8f0', paddingBottom: '4px' }}>Certificări</strong>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      {app.profiles.certifications.map((cert, idx) => (
                        <div key={idx} style={{ paddingLeft: '12px', borderLeft: '2px solid #cbd5e1' }}>
                          <div style={{ fontWeight: 600, fontSize: '14px', color: '#0f172a' }}>{cert.name}</div>
                          <div style={{ fontSize: '13px', color: '#475569' }}>{cert.issuer} | {cert.year || '?'}</div>
                          {cert.certificate_url && <a href={cert.certificate_url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '12px', color: '#087c59' }}>Vezi certificatul</a>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {app.cv_type !== 'pdf' && app.profiles?.projects && app.profiles.projects.length > 0 && (
                  <div style={{ marginBottom: '24px' }}>
                    <strong style={{ display: 'block', fontSize: '14px', color: '#334155', marginBottom: '12px', borderBottom: '1px solid #e2e8f0', paddingBottom: '4px' }}>Proiecte Personale</strong>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      {app.profiles.projects.map((proj, idx) => (
                        <div key={idx} style={{ paddingLeft: '12px', borderLeft: '2px solid #cbd5e1' }}>
                          <div style={{ fontWeight: 600, fontSize: '14px', color: '#0f172a' }}>{proj.title}</div>
                          {(proj.start_date || proj.end_date || proj.is_ongoing) && <div style={{ fontSize: '12px', color: '#64748b' }}>{formatProfileMonth(proj.start_date)} - {proj.is_ongoing ? 'În desfășurare' : formatProfileMonth(proj.end_date)}</div>}
                          {proj.technologies && <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '2px' }}>{proj.technologies}</div>}
                          {proj.link && <a href={proj.link} target="_blank" rel="noopener noreferrer" style={{ fontSize: '12px', color: '#3b82f6' }}>{proj.link}</a>}
                          {proj.description && <div style={{ fontSize: '13px', color: '#475569', marginTop: '4px' }}>{proj.description}</div>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                {app.cv_type !== 'digital' && app.profiles?.cv_url && (
                  <button 
                    className="auth-btn auth-btn--secondary" 
                    style={{ width: 'fit-content', padding: '6px 16px', fontSize: '13px', marginBottom: '16px' }}
                    onClick={async () => {
                      const { data } = await supabase.storage.from('cvs').createSignedUrl(app.profiles.cv_url, 60);
                      if (data?.signedUrl) window.open(data.signedUrl, '_blank');
                    }}
                  >
                    Descarcă CV-ul (PDF)
                  </button>
                )}

                <div style={{ marginTop: '16px', borderTop: '1px solid #f1f5f9', paddingTop: '16px' }}>
                  {/* Inline rejection reason form */}
                  {rejectingId === app.id ? (
                    <div style={{ background: '#fef2f2', borderRadius: '8px', padding: '16px', border: '1px solid #fecaca' }}>
                      <label style={{ display: 'block', fontWeight: 600, fontSize: '14px', color: '#dc2626', marginBottom: '8px' }}>
                        Motiv de respingere (opțional — candidatul îl va vedea):
                      </label>
                      <textarea
                        value={rejectReason}
                        onChange={e => setRejectReason(e.target.value)}
                        rows={3}
                        placeholder="Ex: Poziția a fost ocupată intern, Nu corespunde nivelului de experiență cerut..."
                        style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #fca5a5', fontSize: '14px', resize: 'vertical', boxSizing: 'border-box', marginBottom: '12px' }}
                      />
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          onClick={() => handleUpdateStatus(app.id, 'respinsa', rejectReason || null)}
                          style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '8px 20px', borderRadius: '6px', cursor: 'pointer', fontWeight: 600 }}
                        >
                          Confirmă Respingerea
                        </button>
                        <button
                          onClick={() => { setRejectingId(null); setRejectReason('') }}
                          style={{ background: '#f1f5f9', color: '#475569', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer' }}
                        >
                          Anulează
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                      <button
                        onClick={() => handleUpdateStatus(app.id, 'vizualizata')}
                        style={{ background: '#f1f5f9', color: '#475569', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}
                      >
                        Marchează Vizualizată
                      </button>
                      <button
                        onClick={() => handleUpdateStatus(app.id, 'acceptata')}
                        style={{ background: '#ecfdf5', color: '#059669', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}
                      >
                        Acceptă Candidat
                      </button>
                      <button
                        onClick={() => setRejectingId(app.id)}
                        style={{ background: '#fef2f2', color: '#dc2626', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: '500' }}
                      >
                        Respinge
                      </button>
                      {app.status === 'acceptata' && (
                        <button
                          onClick={() => setSchedulingAppId(app.id)}
                          style={{ background: '#e0e7ff', color: '#4f46e5', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: '600' }}
                        >
                          🗓️ Programează Interviu
                        </button>
                      )}
                    </div>
                  )}

                  {/* Interview Scheduling Form */}
                  {schedulingAppId === app.id && (
                    <div style={{ marginTop: '16px', background: '#eef2ff', borderRadius: '8px', padding: '16px', border: '1px solid #c7d2fe' }}>
                      <h4 style={{ margin: '0 0 12px', fontSize: '15px', color: '#4338ca' }}>Programează un interviu</h4>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '12px' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#3730a3', marginBottom: '4px' }}>Dată și Oră *</label>
                          <input type="datetime-local" value={interviewDate} onChange={e => setInterviewDate(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #a5b4fc', boxSizing: 'border-box' }} />
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#3730a3', marginBottom: '4px' }}>Locație / Link (Meet/Zoom)</label>
                          <input type="text" placeholder="https://meet.google.com/..." value={interviewLink} onChange={e => setInterviewLink(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #a5b4fc', boxSizing: 'border-box' }} />
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#3730a3', marginBottom: '4px' }}>Mesaj Opțional</label>
                          <textarea rows={5} value={interviewMsg} onChange={e => setInterviewMsg(e.target.value)} placeholder="Te invit la un scurt interviu video..." style={{ width: '100%', padding: '12px', borderRadius: '6px', border: '1px solid #a5b4fc', boxSizing: 'border-box', resize: 'vertical', minHeight: '120px' }} />
                        </div>
                        <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                          <button onClick={() => handleScheduleInterview(app.id, app.candidate_id)} style={{ background: '#4f46e5', color: '#fff', border: 'none', padding: '8px 20px', borderRadius: '6px', cursor: 'pointer', fontWeight: 600 }}>Trimite Invitația</button>
                          <button onClick={() => { setSchedulingAppId(null); setInterviewDate(''); setInterviewLink(''); setInterviewMsg('') }} style={{ background: '#fff', color: '#4f46e5', border: '1px solid #c7d2fe', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer' }}>Anulează</button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Display active interview if exists */}
                {app.interviews && app.interviews.length > 0 && (
                  <div style={{ marginTop: '16px', borderTop: '1px solid #f1f5f9', paddingTop: '16px' }}>
                    {app.interviews.map(int => (
                      <div key={int.id} style={{ padding: '12px', borderRadius: '8px', background: int.status === 'propus' ? '#fffbeb' : int.status === 'acceptat' ? '#ecfdf5' : '#fef2f2', border: `1px solid ${int.status === 'propus' ? '#fde68a' : int.status === 'acceptat' ? '#a7f3d0' : '#fecaca'}`, marginBottom: '8px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                          <strong style={{ fontSize: '14px', color: '#1e293b' }}>Interviu: {formatDate(int.scheduled_at)}</strong>
                          <span style={{ fontSize: '12px', fontWeight: 600, padding: '2px 8px', borderRadius: '12px', background: '#fff', border: '1px solid #cbd5e1' }}>{int.status.toUpperCase()}</span>
                        </div>
                        {int.meeting_link && <div style={{ fontSize: '13px', margin: '4px 0' }}><strong>Link:</strong> <a href={int.meeting_link} target="_blank" rel="noopener noreferrer">{int.meeting_link}</a></div>}
                        {int.message && <div style={{ fontSize: '13px', color: '#475569' }}><strong>Mesaj:</strong> {int.message}</div>}
                      </div>
                    ))}
                  </div>
                )}

                {app.status === 'acceptata' && app.profiles && (
                  <div style={{ marginTop: '24px', borderTop: '1px solid #f1f5f9', paddingTop: '16px' }}>
                    <h4 style={{ margin: '0 0 12px', fontSize: '15px', color: '#059669' }}>Chat cu candidatul</h4>
                    <ChatWindow applicationId={app.id} otherUser={app.profiles} />
                  </div>
                )}
              </div>
            ))}
            {hasMore && (
              <button type="button" className="jb-load-more" onClick={loadMoreApplications} disabled={loadingMore}>
                {loadingMore ? 'Se încarcă...' : 'Încarcă mai multe aplicații'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
