import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import CompanyAvatar from '../components/CompanyAvatar'
import './employer.css'

export default function EmployerJobsPage() {
  const { profile } = useAuth()
  const { t, i18n } = useTranslation()
  const isEn = i18n.resolvedLanguage?.startsWith('en')
  const locale = isEn ? 'en-GB' : 'ro-RO'

  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submittingJob, setSubmittingJob] = useState(null)
  const [confirmCloseId, setConfirmCloseId] = useState(null)
  const [openMenuId, setOpenMenuId] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [reloadTick, setReloadTick] = useState(0)

  const formatDate = (dateStr) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const workModeLabel = (job) => {
    if (job.work_mode === 'hybrid') return t('employerJobs.work_mode_hybrid', { defaultValue: 'Hybrid' })
    if (job.work_mode === 'remote' || job.is_remote) return t('employerJobs.work_mode_remote', { defaultValue: 'Remote' })
    return t('employerJobs.work_mode_onsite', { defaultValue: 'On-site' })
  }

  const jobTypeLabel = (jobType) => {
    if (!jobType) return ''
    const key = `employerJobs.job_type_${jobType.replace(/-/g, '_')}`
    return t(key, { defaultValue: jobType })
  }

  const locationLabel = (job) => {
    const parts = [job.city, job.country].filter(Boolean)
    if (parts.length > 0) return parts.join(', ')
    if (job.work_mode === 'remote' || job.is_remote) return t('employerJobs.location_anywhere', { defaultValue: 'Anywhere' })
    return t('employerJobs.location_unspecified', { defaultValue: 'Unspecified' })
  }

  const statusMeta = (status) => {
    if (status === 'activ') {
      return { tone: 'accepted', label: t('employerJobs.status_activ', { defaultValue: 'Active' }) }
    }
    if (status === 'suspendat') {
      return { tone: 'interview', label: t('employerJobs.status_suspendat', { defaultValue: 'Paused' }) }
    }
    return { tone: 'expired', label: t('employerJobs.status_inchis', { defaultValue: 'Closed' }) }
  }

  useEffect(() => {
    if (!profile?.id) return
    let isMounted = true

    async function fetchJobs() {
      setLoading(true)
      setError('')
      try {
        const { data: memberRows, error: memErr } = await supabase
          .from('company_members')
          .select('company_id')
          .eq('user_id', profile.id)

        if (memErr) throw memErr

        const companyIds = (memberRows || []).map((r) => r.company_id)
        if (companyIds.length === 0) {
          if (isMounted) {
            setJobs([])
            setLoading(false)
          }
          return
        }

        const { data, error: fetchError } = await supabase
          .from('jobs')
          .select(`
            *,
            companies ( id, name ),
            applications ( count )
          `)
          .in('company_id', companyIds)
          .order('created_at', { ascending: false })

        if (fetchError) throw fetchError
        if (isMounted) setJobs(data || [])
      } catch (err) {
        if (isMounted) {
          setError(err.message || t('employerJobs.err_load', { defaultValue: 'Failed to load jobs.' }))
        }
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    fetchJobs()
    return () => { isMounted = false }
  }, [profile?.id, t, reloadTick])

  useEffect(() => {
    if (!openMenuId) return

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpenMenuId(null)
        setConfirmCloseId(null)
      }
    }

    const handleClickOutside = (e) => {
      if (!e.target.closest('.emp-action-menu')) {
        setOpenMenuId(null)
        setConfirmCloseId(null)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [openMenuId])

  const counts = useMemo(() => ({
    all: jobs.length,
    activ: jobs.filter((j) => j.status === 'activ').length,
    suspendat: jobs.filter((j) => j.status === 'suspendat').length,
    inchis: jobs.filter((j) => j.status === 'inchis').length,
  }), [jobs])

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return jobs.filter((job) => {
      if (statusFilter !== 'all' && job.status !== statusFilter) return false
      if (!q) return true
      const title = (job.title || '').toLowerCase()
      const company = (job.companies?.name || '').toLowerCase()
      const city = (job.city || '').toLowerCase()
      return title.includes(q) || company.includes(q) || city.includes(q)
    })
  }, [jobs, statusFilter, searchQuery])

  const updateJobStatus = async (jobId, nextStatus) => {
    setSubmittingJob(jobId)
    setError('')
    try {
      const { error: updateErr } = await supabase
        .from('jobs')
        .update({ status: nextStatus })
        .eq('id', jobId)

      if (updateErr) throw updateErr
      setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, status: nextStatus } : j)))
      setConfirmCloseId(null)
      setOpenMenuId(null)
    } catch (err) {
      setError(err.message || t('employerJobs.err_update', { defaultValue: 'Failed to update job status.' }))
    } finally {
      setSubmittingJob(null)
    }
  }

  const resetFilters = () => {
    setStatusFilter('all')
    setSearchQuery('')
  }

  return (
    <div className="emp-page emp-page--jobs">
      <header className="emp-header">
        <div>
          <h1 className="emp-title">{t('employerJobs.title', { defaultValue: 'Job listings' })}</h1>
          <p className="emp-subtitle">{t('employerJobs.subtitle', { defaultValue: 'Manage your open, paused, and closed roles.' })}</p>
        </div>

        <Link to="/new" className="emp-btn emp-btn--primary">
          + {t('dashboard.employer.post_job', { defaultValue: 'Post a job' })}
        </Link>
      </header>

      {error && (
        <div role="alert" className="emp-alert emp-alert--error">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            className="emp-btn emp-btn--secondary emp-btn--sm emp-alert__retry"
          >
            {t('common.retry', { defaultValue: 'Retry' })}
          </button>
        </div>
      )}

      <div className="emp-filter-bar">
        <div className="emp-tabs" role="group" aria-label={t('employerJobs.filter_aria', { defaultValue: 'Filter by status' })}>
          {[
            { key: 'all', label: t('employerJobs.tab_all', { defaultValue: 'All' }), count: counts.all },
            { key: 'activ', label: t('employerJobs.tab_active', { defaultValue: 'Active' }), count: counts.activ },
            { key: 'suspendat', label: t('employerJobs.tab_paused', { defaultValue: 'Paused' }), count: counts.suspendat },
            { key: 'inchis', label: t('employerJobs.tab_closed', { defaultValue: 'Closed' }), count: counts.inchis },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              aria-pressed={statusFilter === tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`emp-tab ${statusFilter === tab.key ? 'emp-tab--active' : ''}`}
            >
              <span>{tab.label}</span>
              <span className="emp-tab__count">({tab.count})</span>
            </button>
          ))}
        </div>

        <div className="emp-search">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('employerJobs.search_placeholder', { defaultValue: 'Search by title, company, or city...' })}
            aria-label={t('employerJobs.search_placeholder', { defaultValue: 'Search by title, company, or city...' })}
            className="emp-search__input"
          />
        </div>
      </div>

      <div className="emp-card">
        {loading ? (
          <div className="emp-skeleton-list" aria-busy="true" aria-label={t('common.loading', { defaultValue: 'Loading...' })}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="emp-skeleton-row">
                <span className="emp-skeleton-avatar" />
                <span className="emp-skeleton-line emp-skeleton-line--md" />
                <span className="emp-skeleton-line emp-skeleton-line--sm" />
              </div>
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="emp-empty">
            <h2 className="emp-empty__title">{t('employerJobs.empty_title', { defaultValue: 'No job listings yet' })}</h2>
            <p className="emp-empty__desc">{t('employerJobs.empty_desc', { defaultValue: 'Publish your first role to start receiving applications.' })}</p>
            <Link to="/new" className="emp-btn emp-btn--primary">
              + {t('dashboard.employer.post_job', { defaultValue: 'Post a job' })}
            </Link>
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="emp-empty">
            <h2 className="emp-empty__title">{t('employerJobs.empty_filtered_title', { defaultValue: 'No matching jobs' })}</h2>
            <p className="emp-empty__desc">{t('employerJobs.empty_filtered_desc', { defaultValue: 'Try adjusting your search or status filter.' })}</p>
            <button type="button" onClick={resetFilters} className="emp-btn emp-btn--secondary">
              {t('employerJobs.reset_filters', { defaultValue: 'Reset filters' })}
            </button>
          </div>
        ) : (
          <div className="emp-table-wrap">
            <table className="emp-table">
              <thead>
                <tr>
                  <th scope="col">{t('employerJobs.col_role', { defaultValue: 'Role' })}</th>
                  <th scope="col">{t('employerJobs.col_status', { defaultValue: 'Status' })}</th>
                  <th scope="col">{t('employerJobs.col_stats', { defaultValue: 'Activity' })}</th>
                  <th scope="col">{t('employerJobs.col_posted', { defaultValue: 'Posted' })}</th>
                  <th scope="col" className="emp-table__th-actions">{t('employerJobs.col_actions', { defaultValue: 'Actions' })}</th>
                </tr>
              </thead>
              <tbody>
                {filteredJobs.map((job) => {
                  const meta = statusMeta(job.status)
                  const appCount = job.applications?.[0]?.count ?? 0
                  const viewsCount = job.views_count ?? 0
                  const isBusy = submittingJob === job.id
                  const isMenuOpen = openMenuId === job.id

                  return (
                    <tr key={job.id}>
                      <td data-label={t('employerJobs.col_role', { defaultValue: 'Role' })}>
                        <div className="emp-row__main">
                          <CompanyAvatar name={job.companies?.name} size="sm" />
                          <div className="emp-row__text">
                            <Link
                              to={`/dashboard/jobs/${job.id}/applications`}
                              className="emp-row__title emp-row__title-link"
                            >
                              {job.title}
                            </Link>
                            <div className="emp-row__meta">
                              {job.companies?.name || '—'} · {locationLabel(job)} · {workModeLabel(job)}
                              {job.job_type ? ` · ${jobTypeLabel(job.job_type)}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td data-label={t('employerJobs.col_status', { defaultValue: 'Status' })}>
                        <span className={`ui-status-badge ui-status-badge--${meta.tone}`} data-audience="employer">
                          <span className="ui-status-badge__dot" aria-hidden="true" />
                          <span>{meta.label}</span>
                        </span>
                      </td>
                      <td data-label={t('employerJobs.col_stats', { defaultValue: 'Activity' })} className="emp-table__activity">
                        <div className={appCount > 0 ? 'emp-table__applicants--active' : ''}>
                          {t('employerJobs.applicants_count', { count: appCount })}
                        </div>
                        <div className="emp-row__meta">{t('employerJobs.views_count', { count: viewsCount })}</div>
                      </td>
                      <td data-label={t('employerJobs.col_posted', { defaultValue: 'Posted' })} className="emp-table__date">
                        {formatDate(job.created_at)}
                      </td>
                      <td data-label={t('employerJobs.col_actions', { defaultValue: 'Actions' })} className="emp-table__td-actions">
                        <div className="emp-table__actions">
                          <Link
                            to={`/dashboard/jobs/${job.id}/applications`}
                            className="emp-btn emp-btn--secondary emp-btn--sm"
                            aria-label={`${t('employerJobs.view_applications', { defaultValue: 'View applications' })} — ${job.title}`}
                          >
                            {t('employerJobs.view_applications', { defaultValue: 'View applications' })}
                          </Link>

                          <div className="emp-action-menu">
                            <button
                              type="button"
                              aria-haspopup="menu"
                              aria-expanded={isMenuOpen}
                              aria-label={`${t('employerJobs.more_actions', { defaultValue: 'More actions' })} — ${job.title}`}
                              disabled={isBusy}
                              onClick={() => {
                                setOpenMenuId(isMenuOpen ? null : job.id)
                                setConfirmCloseId(null)
                              }}
                              className="emp-btn emp-btn--secondary emp-btn--sm emp-action-menu__trigger"
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <circle cx="5" cy="12" r="2" />
                                <circle cx="12" cy="12" r="2" />
                                <circle cx="19" cy="12" r="2" />
                              </svg>
                            </button>

                            {isMenuOpen && (
                              <div className="emp-action-menu__popover" role="menu">
                                <Link
                                  to={`/dashboard/jobs/${job.id}/edit`}
                                  role="menuitem"
                                  className="emp-action-menu__item"
                                  onClick={() => setOpenMenuId(null)}
                                >
                                  {t('employerJobs.edit_btn', { defaultValue: 'Edit' })}
                                </Link>

                                {job.status === 'activ' && (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    disabled={isBusy}
                                    onClick={() => updateJobStatus(job.id, 'suspendat')}
                                    className="emp-action-menu__item"
                                  >
                                    {t('employerJobs.pause_btn', { defaultValue: 'Pause' })}
                                  </button>
                                )}

                                {job.status === 'suspendat' && (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    disabled={isBusy}
                                    onClick={() => updateJobStatus(job.id, 'activ')}
                                    className="emp-action-menu__item emp-action-menu__item--accent"
                                  >
                                    {t('employerJobs.resume_btn', { defaultValue: 'Resume' })}
                                  </button>
                                )}

                                {job.status !== 'inchis' ? (
                                  confirmCloseId === job.id ? (
                                    <div className="emp-action-menu__confirm">
                                      <button
                                        type="button"
                                        role="menuitem"
                                        disabled={isBusy}
                                        onClick={() => updateJobStatus(job.id, 'inchis')}
                                        className="emp-action-menu__item emp-action-menu__item--danger"
                                      >
                                        {t('employerJobs.confirm_close_btn', { defaultValue: 'Confirm close' })}
                                      </button>
                                      <button
                                        type="button"
                                        role="menuitem"
                                        disabled={isBusy}
                                        onClick={() => setConfirmCloseId(null)}
                                        className="emp-action-menu__item"
                                      >
                                        {t('common.cancel', { defaultValue: 'Cancel' })}
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      role="menuitem"
                                      disabled={isBusy}
                                      onClick={() => setConfirmCloseId(job.id)}
                                      className="emp-action-menu__item emp-action-menu__item--danger"
                                    >
                                      {t('employerJobs.close_btn', { defaultValue: 'Close' })}
                                    </button>
                                  )
                                ) : (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    disabled={isBusy}
                                    onClick={() => updateJobStatus(job.id, 'activ')}
                                    className="emp-action-menu__item"
                                  >
                                    {t('employerJobs.reopen_btn', { defaultValue: 'Reopen' })}
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
