import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'

export default function EmployerJobsPage() {
  const { profile } = useAuth()
  const { t, i18n } = useTranslation()
  const isEn = i18n.resolvedLanguage?.startsWith('en')

  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submittingJob, setSubmittingJob] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  const formatDate = (dateStr) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString(isEn ? 'en-GB' : 'ro-RO', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const workModeLabel = (job) => {
    if (job.work_mode === 'hybrid') return isEn ? 'Hybrid' : 'Hibrid'
    if (job.work_mode === 'remote' || job.is_remote) return 'Remote'
    return 'On-site'
  }

  const locationLabel = (job) => {
    const parts = [job.city, job.country].filter(Boolean)
    if (parts.length > 0) return parts.join(', ')
    if (job.work_mode === 'remote' || job.is_remote) return isEn ? 'Anywhere' : 'Oriunde'
    return isEn ? 'Unspecified' : 'Nespecificată'
  }

  const statusMeta = (status) => {
    const map = {
      activ: {
        label: isEn ? 'Active' : 'Activ',
        bg: '#ecfdf5',
        color: '#047857',
        border: '#a7f3d0',
      },
      suspendat: {
        label: isEn ? 'Paused' : 'Suspendat',
        bg: '#fffbeb',
        color: '#b45309',
        border: '#fde68a',
      },
      inchis: {
        label: isEn ? 'Closed' : 'Închis',
        bg: '#f3f4f6',
        color: '#4b5563',
        border: '#e5e7eb',
      },
    }
    return map[status] || map.inchis
  }

  useEffect(() => {
    if (!profile) return
    let isMounted = true

    async function fetchJobs() {
      setLoading(true)
      setError('')
      try {
        // First get all company IDs the user is a member of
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
          setError(err.message || (isEn ? 'Failed to load jobs.' : 'Eroare la încărcarea joburilor.'))
        }
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    fetchJobs()
    return () => { isMounted = false }
  }, [profile, isEn])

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
      return (
        job.title?.toLowerCase().includes(q) ||
        job.companies?.name?.toLowerCase().includes(q) ||
        job.city?.toLowerCase().includes(q)
      )
    })
  }, [jobs, statusFilter, searchQuery])

  async function handleStatusChange(job, newStatus) {
    if (newStatus === 'inchis') {
      const msg = isEn
        ? 'Close this job listing? Candidates will no longer be able to apply.'
        : 'Închizi acest anunț? Candidații nu vor mai putea aplica.'
      if (!window.confirm(msg)) return
    }

    setSubmittingJob(job.id)
    setError('')
    try {
      const { error: updateError } = await supabase
        .from('jobs')
        .update({ status: newStatus })
        .eq('id', job.id)

      if (updateError) throw updateError

      setJobs((prev) =>
        prev.map((j) => (j.id === job.id ? { ...j, status: newStatus } : j))
      )
    } catch (err) {
      setError(err.message || (isEn ? 'Could not update job status.' : 'Eroare la actualizarea statusului.'))
    } finally {
      setSubmittingJob(null)
    }
  }

  const tabs = [
    { id: 'all', label: isEn ? 'All' : 'Toate', count: counts.all },
    { id: 'activ', label: isEn ? 'Active' : 'Active', count: counts.activ },
    { id: 'suspendat', label: isEn ? 'Paused' : 'Suspendate', count: counts.suspendat },
    { id: 'inchis', label: isEn ? 'Closed' : 'Închise', count: counts.inchis },
  ]

  return (
    <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '32px 24px 64px' }}>
      {/* Header unic, curat */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.625rem', fontWeight: 700, color: '#111827', margin: 0, letterSpacing: '-0.02em' }}>
            {t('employerJobs.title', isEn ? 'Job listings' : 'Anunțurile tale')}
          </h1>
          <p style={{ fontSize: '0.9rem', color: '#6b7280', margin: '4px 0 0' }}>
            {t('employerJobs.subtitle', isEn ? 'Manage your open roles and review incoming applications.' : 'Gestionează rolurile deschise și urmărește aplicațiile primite.')}
          </p>
        </div>

        <Link
          to="/new"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: '#059669',
            color: '#ffffff',
            fontWeight: 600,
            fontSize: '0.875rem',
            padding: '10px 18px',
            borderRadius: '8px',
            textDecoration: 'none',
            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
          }}
        >
          <span>+</span>
          <span>{t('employerJobs.post_new', isEn ? 'Post a job' : 'Publică un job')}</span>
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            padding: '12px 16px',
            borderRadius: '8px',
            fontSize: '0.875rem',
            marginBottom: '20px',
          }}
        >
          {error}
        </div>
      )}

      {/* Bară de filtrare (Tabs + Search) */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          marginBottom: '16px',
        }}
      >
        <div
          role="tablist"
          style={{
            display: 'inline-flex',
            gap: '4px',
            backgroundColor: '#f3f4f6',
            padding: '4px',
            borderRadius: '8px',
          }}
        >
          {tabs.map((tab) => {
            const active = statusFilter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(tab.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.8125rem',
                  fontWeight: active ? 600 : 500,
                  backgroundColor: active ? '#ffffff' : 'transparent',
                  color: active ? '#111827' : '#6b7280',
                  boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                <span>{tab.label}</span>
                <span
                  style={{
                    fontSize: '0.75rem',
                    padding: '1px 6px',
                    borderRadius: '999px',
                    backgroundColor: active ? '#ecfdf5' : '#e5e7eb',
                    color: active ? '#047857' : '#4b5563',
                    fontWeight: 600,
                  }}
                >
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>

        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={isEn ? 'Search by title, company or city...' : 'Caută după titlu, companie sau oraș...'}
          style={{
            width: '100%',
            maxWidth: '280px',
            padding: '8px 12px',
            fontSize: '0.875rem',
            border: '1px solid #d1d5db',
            borderRadius: '8px',
            backgroundColor: '#ffffff',
            color: '#111827',
            outline: 'none',
          }}
        />
      </div>

      {/* Tabel sobru și aerisit */}
      <div
        style={{
          backgroundColor: '#ffffff',
          border: '1px solid #e5e7eb',
          borderRadius: '10px',
          overflow: 'hidden',
        }}
      >
        {loading ? (
          <div style={{ padding: '48px 24px', textAlign: 'center', color: '#6b7280', fontSize: '0.9rem' }}>
            {isEn ? 'Loading your job listings...' : 'Se încarcă anunțurile...'}
          </div>
        ) : filteredJobs.length === 0 ? (
          <div style={{ padding: '56px 24px', textAlign: 'center' }}>
            <p style={{ fontSize: '1rem', fontWeight: 600, color: '#111827', margin: '0 0 6px' }}>
              {jobs.length === 0
                ? (isEn ? 'No job listings yet' : 'Nu ai publicat niciun job încă')
                : (isEn ? 'No matching jobs' : 'Niciun job nu corespunde filtrelor')}
            </p>
            <p style={{ fontSize: '0.875rem', color: '#6b7280', margin: '0 0 20px' }}>
              {jobs.length === 0
                ? (isEn ? 'Create your first listing to start receiving applications.' : 'Publică primul tău anunț pentru a primi aplicații de la candidați.')
                : (isEn ? 'Try clearing your search or switching status tabs.' : 'Încearcă să resetezi căutarea sau să schimbi filtrul de status.')}
            </p>
            {jobs.length === 0 && (
              <Link
                to="/new"
                style={{
                  display: 'inline-block',
                  backgroundColor: '#059669',
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                  padding: '9px 16px',
                  borderRadius: '8px',
                  textDecoration: 'none',
                }}
              >
                + {isEn ? 'Post a job' : 'Publică un job'}
              </Link>
            )}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: '#f9fafb' }}>
                  <th style={thStyle}>{isEn ? 'Role' : 'Rol'}</th>
                  <th style={thStyle}>{isEn ? 'Company' : 'Companie'}</th>
                  <th style={thStyle}>{isEn ? 'Applicants' : 'Aplicanți'}</th>
                  <th style={thStyle}>{isEn ? 'Posted' : 'Publicat'}</th>
                  <th style={thStyle}>{isEn ? 'Status' : 'Status'}</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>{isEn ? 'Actions' : 'Acțiuni'}</th>
                </tr>
              </thead>
              <tbody>
                {filteredJobs.map((job, idx) => {
                  const badge = statusMeta(job.status)
                  const appCount = job.applications?.[0]?.count ?? 0
                  const isBusy = submittingJob === job.id

                  return (
                    <tr
                      key={job.id}
                      style={{
                        borderBottom: idx === filteredJobs.length - 1 ? 'none' : '1px solid #f3f4f6',
                      }}
                    >
                      <td style={tdStyle}>
                        <Link
                          to={`/job-board/${job.id}`}
                          style={{
                            fontWeight: 600,
                            fontSize: '0.9rem',
                            color: '#111827',
                            textDecoration: 'none',
                          }}
                        >
                          {job.title}
                        </Link>
                        <div style={{ fontSize: '0.8rem', color: '#6b7280', marginTop: '2px' }}>
                          {workModeLabel(job)} · {locationLabel(job)}
                          {job.job_type ? ` · ${job.job_type}` : ''}
                        </div>
                      </td>

                      <td style={{ ...tdStyle, fontSize: '0.875rem', color: '#374151' }}>
                        {job.companies?.name || '—'}
                      </td>

                      <td style={tdStyle}>
                        <Link
                          to={`/dashboard/jobs/${job.id}/applications`}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '0.8125rem',
                            fontWeight: 600,
                            color: appCount > 0 ? '#047857' : '#6b7280',
                            backgroundColor: appCount > 0 ? '#ecfdf5' : '#f3f4f6',
                            padding: '4px 10px',
                            borderRadius: '999px',
                            textDecoration: 'none',
                          }}
                        >
                          <span>{appCount}</span>
                          <span>{isEn ? (appCount === 1 ? 'applicant' : 'applicants') : (appCount === 1 ? 'aplicant' : 'aplicanți')}</span>
                        </Link>
                      </td>

                      <td style={{ ...tdStyle, fontSize: '0.8125rem', color: '#6b7280', whiteSpace: 'nowrap' }}>
                        {formatDate(job.created_at)}
                      </td>

                      <td style={tdStyle}>
                        <span
                          style={{
                            display: 'inline-block',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            padding: '3px 9px',
                            borderRadius: '999px',
                            backgroundColor: badge.bg,
                            color: badge.color,
                            border: `1px solid ${badge.border}`,
                          }}
                        >
                          {badge.label}
                        </span>
                      </td>

                      <td style={{ ...tdStyle, textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                          <Link
                            to={`/dashboard/jobs/${job.id}/applications`}
                            style={secondaryBtnStyle}
                          >
                            {isEn ? 'Review' : 'Aplicări'}
                          </Link>

                          {job.status === 'activ' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(job, 'suspendat')}
                              style={ghostBtnStyle}
                            >
                              {isEn ? 'Pause' : 'Suspendă'}
                            </button>
                          )}

                          {job.status === 'suspendat' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(job, 'activ')}
                              style={ghostBtnStyle}
                            >
                              {isEn ? 'Resume' : 'Activează'}
                            </button>
                          )}

                          {job.status !== 'inchis' ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(job, 'inchis')}
                              style={dangerGhostBtnStyle}
                            >
                              {isEn ? 'Close' : 'Închide'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(job, 'activ')}
                              style={ghostBtnStyle}
                            >
                              {isEn ? 'Reopen' : 'Redeschide'}
                            </button>
                          )}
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

const thStyle = {
  padding: '11px 16px',
  fontSize: '0.75rem',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: '#6b7280',
}

const tdStyle = {
  padding: '14px 16px',
  verticalAlign: 'middle',
}

const secondaryBtnStyle = {
  display: 'inline-block',
  padding: '6px 11px',
  fontSize: '0.8125rem',
  fontWeight: 600,
  color: '#111827',
  backgroundColor: '#ffffff',
  border: '1px solid #d1d5db',
  borderRadius: '6px',
  textDecoration: 'none',
  cursor: 'pointer',
}

const ghostBtnStyle = {
  padding: '6px 10px',
  fontSize: '0.8125rem',
  fontWeight: 500,
  color: '#4b5563',
  backgroundColor: 'transparent',
  border: '1px solid transparent',
  borderRadius: '6px',
  cursor: 'pointer',
}

const dangerGhostBtnStyle = {
  padding: '6px 10px',
  fontSize: '0.8125rem',
  fontWeight: 500,
  color: '#b91c1c',
  backgroundColor: 'transparent',
  border: '1px solid transparent',
  borderRadius: '6px',
  cursor: 'pointer',
}