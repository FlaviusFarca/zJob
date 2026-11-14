import { useEffect, useMemo, useState } from 'react'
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
  noua: { color: '#1d4ed8', bg: '#eff6ff', border: '#bfdbfe' },
  vizualizata: { color: '#0369a1', bg: '#f0f9ff', border: '#bae6fd' },
  acceptata: { color: '#15803d', bg: '#f0fdf4', border: '#bbf7d0' },
  respinsa: { color: '#b91c1c', bg: '#fef2f2', border: '#fecaca' },
  expirata: { color: '#64748b', bg: '#f1f5f9', border: '#cbd5e1' },
}

function getCompanyInitials(name) {
  if (!name) return '?'
  const words = name.trim().split(/\s+/)
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

function ApplicationItem({ app, withdrawingId, onWithdraw, onInterviewResponse }) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage?.startsWith('en') ? 'en-GB' : 'ro-RO'
  const statusLabel = status => t(`candidateApplications.status.${status}`, { defaultValue: status })
  const job = app.jobs
  if (!job) return null

  const statusInfo = {
    label: statusLabel(app.status),
    ...(STATUS_STYLES[app.status] || { color: '#475569', bg: '#f1f5f9', border: '#e2e8f0' }),
  }
  const workMode = job.work_mode === 'hybrid'
    ? t('jobBoard.hybrid')
    : job.work_mode === 'remote' || job.is_remote
      ? t('jobBoard.remote')
      : t('jobBoard.on_site')
  const location = [job.city, job.country].filter(Boolean).join(', ')
    || (job.work_mode === 'remote' || job.is_remote ? t('jobBoard.anywhere') : t('jobBoard.location_unspecified'))

  const pendingInterview = app.interviews?.find(i => i.status === 'propus')
  const acceptedInterview = app.interviews?.find(i => i.status === 'acceptat')

  return (
    <details className={`application-card ${pendingInterview ? 'application-card--highlight' : ''}`} open={Boolean(pendingInterview)}>
      <summary className="application-card__summary">
        <button
          type="button"
          className="application-card__remove"
          disabled={withdrawingId === app.id}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            const isOngoing = ['noua', 'vizualizata'].includes(app.status)
            const msg = isOngoing
              ? t('candidateApplications.withdraw_confirm')
              : t('candidateApplications.delete_confirm', { defaultValue: 'Ștergi această aplicație din istoric?' })
            if (window.confirm(msg)) onWithdraw(app.id)
          }}
          title={['noua', 'vizualizata'].includes(app.status) ? t('candidateApplications.withdraw') : t('common.delete', { defaultValue: 'Șterge' })}
          aria-label={['noua', 'vizualizata'].includes(app.status) ? t('candidateApplications.withdraw') : t('common.delete', { defaultValue: 'Șterge' })}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
        <div className="application-card__left">
          <div className="application-card__avatar" aria-hidden="true">
            {getCompanyInitials(job.companies?.name)}
          </div>

          <div className="application-card__content">
            <div className="application-card__title-line">
              <h3 className="application-card__title">
                <Link
                  to={`/job-board/${job.id}`}
                  className="application-card__title-link"
                  onClick={e => e.stopPropagation()}
                >
                  {job.title}
                </Link>
              </h3>
              {pendingInterview && (
                <span className="application-card__interview-pill application-card__interview-pill--pending">
                  {t('candidateApplications.interview_invitation', { defaultValue: 'Invitație la interviu' })}
                </span>
              )}
              {!pendingInterview && acceptedInterview && (
                <span className="application-card__interview-pill application-card__interview-pill--accepted">
                  {t('candidateApplications.interview_scheduled', { defaultValue: 'Interviu programat' })} ·{' '}
                  {new Date(acceptedInterview.scheduled_at).toLocaleDateString(language, { day: 'numeric', month: 'short' })}
                </span>
              )}
            </div>

            <div className="application-card__company">{job.companies?.name}</div>

            <div className="application-card__meta">
              <span className="application-card__mode-badge">{workMode}</span>
              <span>{location}</span>
              <span className="application-card__dot" aria-hidden="true">•</span>
              <span>{t(`jobTypes.${job.job_type}`, { defaultValue: job.job_type })}</span>
              <span className="application-card__dot" aria-hidden="true">•</span>
              <span>{t('candidateApplications.submitted_on', { date: new Date(app.created_at).toLocaleDateString(language) })}</span>
            </div>
          </div>
        </div>

        <div className="application-card__right">
          <span
            className="application-card__status"
            style={{
              '--status-color': statusInfo.color,
              '--status-bg': statusInfo.bg,
              '--status-border': statusInfo.border,
            }}
          >
            {statusInfo.label}
          </span>
          <span className="application-card__expand-label">
            {t('candidateApplications.details')}
            <svg className="application-card__chevron" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m4 6 4 4 4-4" />
            </svg>
          </span>
        </div>
      </summary>

      <div className="application-card__details">
        {app.status === 'expirata' && (
          <p className="application-card__expired-note">
            {t('candidateApplications.expired_note')}
          </p>
        )}
        {app.interviews?.length > 0 && (
          <div className="application-card__interviews">
            {app.interviews.map(interview => (
              <div key={interview.id} className={`application-card__interview application-card__interview--${interview.status}`}>
                <div className="application-card__interview-header">
                  <h4>
                    {interview.status === 'propus'
                      ? t('candidateApplications.interview_invitation')
                      : interview.status === 'acceptat'
                        ? t('candidateApplications.interview_scheduled')
                        : t('candidateApplications.interview_declined')}
                  </h4>
                </div>
                <div className="application-card__interview-grid">
                  <div><strong>{t('candidateApplications.date')}:</strong> {new Date(interview.scheduled_at).toLocaleString(language)}</div>
                  {interview.meeting_link && (
                    <div>
                      <strong>{t('candidateApplications.location_link')}:</strong>{' '}
                      <a href={interview.meeting_link} target="_blank" rel="noopener noreferrer">{interview.meeting_link}</a>
                    </div>
                  )}
                  {interview.message && <div><strong>{t('candidateApplications.message')}:</strong> {interview.message}</div>}
                </div>
                {interview.status === 'propus' && (
                  <>
                    <div className="application-card__interview-actions">
                      <button
                        type="button"
                        className="application-card__btn application-card__btn--confirm"
                        onClick={() => onInterviewResponse(interview.id, app.id, 'acceptat')}
                      >
                        {t('candidateApplications.confirm_attendance')}
                      </button>
                      <button
                        type="button"
                        className="application-card__btn application-card__btn--decline"
                        onClick={() => onInterviewResponse(interview.id, app.id, 'respins')}
                      >
                        {t('candidateApplications.decline')}
                      </button>
                    </div>
                    <p className="application-card__interview-note">{t('candidateApplications.reschedule_hint')}</p>
                  </>
                )}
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

        {app.application_timeline?.length > 0 && (
          <section className="application-card__timeline" aria-label={t('candidateApplications.timeline')}>
            <h4 className="application-card__timeline-title">{t('candidateApplications.timeline')}</h4>
            <div className="application-card__events">
              {app.application_timeline.map((event, index) => {
                const isLast = index === app.application_timeline.length - 1
                const eventStatus = { label: statusLabel(event.status), ...(STATUS_STYLES[event.status] || { bg: '#f1f5f9', color: '#475569' }) }
                return (
                  <div key={event.id} className="application-card__event">
                    <span className="application-card__event-dot" style={{ background: isLast ? eventStatus.color : '#cbd5e1' }} />
                    <div className="application-card__event-body">
                      <div className="application-card__event-row">
                        <strong style={{ color: isLast ? eventStatus.color : '#334155', fontWeight: isLast ? 600 : 500 }}>
                          {eventStatus.label}
                        </strong>
                        <time>{new Date(event.created_at).toLocaleString(language, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
                      </div>
                      {isLast && event.status === 'respinsa' && app.rejection_reason && (
                        <p className="application-card__rejection">
                          <strong>{t('candidateApplications.rejection_reason')}</strong> {app.rejection_reason}
                        </p>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        <div className="application-card__details-footer">
          <Link to={`/job-board/${job.id}`} className="application-card__job-link">
            {t('candidateApplications.view_job')} <span aria-hidden="true">↗</span>
          </Link>

          {['noua', 'vizualizata'].includes(app.status) && (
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
          )}
        </div>
      </div>
    </details>
  )
}

export default function CandidateApplicationsPage() {
  const { profile } = useAuth()
  const { t } = useTranslation()
  const [applications, setApplications] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [withdrawingId, setWithdrawingId] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortOrder, setSortOrder] = useState('newest')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    async function fetchData() {
      if (!profile) return
      setLoading(true)
      const { data: appsData, count } = await supabase
        .from('applications')
        .select(APPLICATION_SELECT, { count: 'exact' })
        .eq('candidate_id', profile.id)
        .order('created_at', { ascending: false })
        .range(0, APPLICATION_PAGE_SIZE - 1)

      if (!cancelled && appsData) {
        setApplications(appsData.map(app => ({
          ...app,
          application_timeline: (app.application_timeline || []).sort((a, b) => new Date(a.created_at) - new Date(b.created_at)),
        })))
        setTotalCount(typeof count === 'number' ? count : appsData.length)
        setHasMore(typeof count === 'number' ? appsData.length < count : appsData.length === APPLICATION_PAGE_SIZE)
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
      setApplications(current => {
        const updated = [...current, ...data.map(app => ({
          ...app,
          application_timeline: (app.application_timeline || []).sort((a, b) => new Date(a.created_at) - new Date(b.created_at)),
        }))]
        setHasMore(updated.length < totalCount)
        return updated
      })
    }
    setLoadingMore(false)
  }

  const handleWithdraw = async (appId) => {
    setWithdrawingId(appId)
    setError('')
    const { data: deletedRows, error: deleteError } = await supabase
      .from('applications')
      .delete()
      .eq('id', appId)
      .eq('candidate_id', profile.id)
      .select('id')

    if (deleteError || !deletedRows?.length) {
      setError(deleteError?.message || t('candidateApplications.withdraw_error', { defaultValue: 'Nu s-a putut retrage aplicația.' }))
      setWithdrawingId(null)
      return
    }

    setApplications((prev) => prev.filter((app) => app.id !== appId))
    setTotalCount((prev) => Math.max(0, prev - 1))
    setWithdrawingId(null)
  }

  const handleInterviewResponse = async (interviewId, appId, newStatus) => {
    const { error } = await supabase.from('interviews').update({ status: newStatus }).eq('id', interviewId)
    if (!error) {
      setApplications(apps => apps.map(app => app.id !== appId || !app.interviews ? app : {
        ...app,
        interviews: app.interviews.map(interview => interview.id === interviewId ? { ...interview, status: newStatus } : interview),
      }))
    } else {
      alert(`${t('candidateApplications.response_error')}: ${error.message}`)
    }
  }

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

  const ongoingApplications = filteredApplications.filter(app => ['noua', 'vizualizata'].includes(app.status))
  const completedApplications = filteredApplications.filter(app => ['acceptata', 'respinsa', 'expirata'].includes(app.status))
  const interviewCount = useMemo(
    () => applications.filter(app => app.interviews?.some(i => i.status === 'propus' || i.status === 'acceptat')).length,
    [applications]
  )

  const renderApplication = app => (
    <ApplicationItem
      key={app.id}
      app={app}
      withdrawingId={withdrawingId}
      onWithdraw={handleWithdraw}
      onInterviewResponse={handleInterviewResponse}
    />
  )

  const filterTabs = [
    { id: 'all', label: t('candidateApplications.filter_all', { defaultValue: 'All' }), count: applications.length },
    { id: 'noua', label: t('candidateApplications.status.noua', { defaultValue: 'Submitted' }), count: applications.filter(a => a.status === 'noua').length },
    { id: 'vizualizata', label: t('candidateApplications.status.vizualizata', { defaultValue: 'Viewed' }), count: applications.filter(a => a.status === 'vizualizata').length },
    { id: 'interviews', label: t('candidateApplications.filter_interviews', { defaultValue: 'Interviews' }), count: interviewCount },
    { id: 'acceptata', label: t('candidateApplications.status.acceptata', { defaultValue: 'Accepted' }), count: applications.filter(a => a.status === 'acceptata').length },
    { id: 'respinsa', label: t('candidateApplications.status.respinsa', { defaultValue: 'Rejected' }), count: applications.filter(a => a.status === 'respinsa').length },
    { id: 'expirata', label: t('candidateApplications.status.expirata', { defaultValue: 'No response' }), count: applications.filter(a => a.status === 'expirata').length },
  ]

  if (loading) {
    return (
      <div className="dash-layout applications-layout">
        <main className="dash-main applications-page" aria-busy="true">
          <div className="applications-page__header">
            <div>
              <h1>{t('candidateApplications.title')}</h1>
              <p>{t('candidateApplications.intro')}</p>
            </div>
          </div>
          <div className="applications-list">
            {[1, 2, 3, 4].map(n => (
              <div key={n} className="application-card-skeleton" />
            ))}
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="dash-layout applications-layout">
      <main className="dash-main applications-page">
        <div className="applications-page__header">
          <div>
            <h1>{t('candidateApplications.title')}</h1>
            <p>{t('candidateApplications.intro')}</p>
          </div>
          <div className="applications-page__count">
            <strong>{totalCount}</strong>
            <span>{t('candidateApplications.total_label', { defaultValue: 'applications' })}</span>
          </div>
        </div>
        {error && <p className="jb-filter-warning" role="alert">{error}</p>}

        {applications.length > 0 && (
          <div className="applications-toolbar">
            <div className="applications-tabs" role="tablist">
              {filterTabs.map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === tab.id}
                  className={`applications-tab ${statusFilter === tab.id ? 'applications-tab--active' : ''}`}
                  onClick={() => setStatusFilter(tab.id)}
                >
                  <span>{tab.label}</span>
                  <span className="applications-tab__count">{tab.count}</span>
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="search"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={t('candidateApplications.search_placeholder', { defaultValue: 'Search role or company...' })}
                className="applications-search"
                aria-label={t('candidateApplications.search_placeholder', { defaultValue: 'Search role or company...' })}
              />
              <select
                value={sortOrder}
                onChange={e => setSortOrder(e.target.value)}
                className="applications-search"
                style={{ minWidth: '205px', cursor: 'pointer' }}
                aria-label={t('candidateApplications.sort_label', { defaultValue: 'Sort by application date' })}
              >
                <option value="newest">
                  {t('candidateApplications.sort_applied_newest', { defaultValue: 'Applied: Most recent' })}
                </option>
                <option value="oldest">
                  {t('candidateApplications.sort_applied_oldest', { defaultValue: 'Applied: Oldest first' })}
                </option>
              </select>
            </div>
          </div>
        )}

        {applications.length === 0 ? (
          <div className="applications-empty">
            <span className="applications-empty__mark" aria-hidden="true">↗</span>
            <h2>{t('candidateApplications.empty_title')}</h2>
            <p>{t('candidateApplications.empty_copy')}</p>
            <Link to="/job-board" className="applications-empty__action">
              {t('candidateApplications.browse_jobs')} <span aria-hidden="true">→</span>
            </Link>
          </div>
        ) : filteredApplications.length === 0 ? (
          <div className="applications-empty">
            <h2>{t('candidateApplications.no_filter_results', { defaultValue: 'No matching applications' })}</h2>
            <button
              type="button"
              className="applications-empty__action"
              onClick={() => { setStatusFilter('all'); setSearchQuery('') }}
            >
              {t('jobBoard.reset_filters', { defaultValue: 'Reset filters' })}
            </button>
          </div>
        ) : (
          <div className="applications-groups">
            {ongoingApplications.length > 0 && (
              <section className="applications-group">
                <div className="applications-group__header">
                  <h2>{t('candidateApplications.ongoing')}</h2>
                  <span>{ongoingApplications.length}</span>
                </div>
                <div className="applications-list">{ongoingApplications.map(renderApplication)}</div>
              </section>
            )}

            {completedApplications.length > 0 && (
              <section className="applications-group applications-group--completed">
                <div className="applications-group__header">
                  <h2>{t('candidateApplications.completed')}</h2>
                  <span>{completedApplications.length}</span>
                </div>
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
