import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'

export default function AdminJobsPage() {
  const { profile } = useAuth()
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (profile?.role !== 'admin') return
    fetchJobs()
  }, [profile?.role])

  async function fetchJobs() {
    setLoading(true)
    const { data, error } = await supabase
      .from('jobs')
      .select('*, companies(name)')
      .order('created_at', { ascending: false })

    if (!error && data) {
      setJobs(data)
    }
    setLoading(false)
  }

  const handleUpdateStatus = async (jobId, newStatus) => {
    if (!window.confirm(`Esti sigur ca vrei sa schimbi statusul in "${newStatus}"?`)) return
    
    const { error } = await supabase
      .from('jobs')
      .update({ status: newStatus })
      .eq('id', jobId)
      
    if (!error) {
      setJobs(j => j.map(x => x.id === jobId ? { ...x, status: newStatus } : x))
    } else {
      alert('Eroare: ' + error.message)
    }
  }

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('ro-RO', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    })
  }

  const filteredJobs = useMemo(() => {
    if (!search.trim()) return jobs
    const q = search.toLowerCase()
    return jobs.filter(j =>
      j.title?.toLowerCase().includes(q) ||
      j.companies?.name?.toLowerCase().includes(q) ||
      j.city?.toLowerCase().includes(q) ||
      j.country?.toLowerCase().includes(q)
    )
  }, [jobs, search])

  const activeCount = jobs.filter(j => j.status === 'activ').length
  const suspendedCount = jobs.filter(j => j.status === 'suspendat').length

  if (loading) {
    return (
      <div className="admin-layout">
        <div className="dash-loading">Se incarca joburile...</div>
      </div>
    )
  }

  return (
    <div className="admin-layout">
      <div className="admin-header">
        <Link to="/dashboard" className="admin-header__back">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: 'middle', marginRight: '6px' }}><polyline points="15 18 9 12 15 6"/></svg>
          Inapoi la Dashboard
        </Link>
        <h1 className="admin-header__title">Gestiune Joburi</h1>
      </div>

      {/* Counters */}
      <div className="admin-counters">
        <span className="admin-counter admin-counter--total">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
          {jobs.length} total
        </span>
        <span className="admin-counter admin-counter--active">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          {activeCount} active
        </span>
        <span className="admin-counter admin-counter--suspended">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
          {suspendedCount} suspendate
        </span>
      </div>

      {/* Search */}
      <div className="admin-search">
        <span className="admin-search__icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        </span>
        <input
          type="text"
          className="admin-search__input"
          placeholder="Cauta dupa titlu, companie sau locatie..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {filteredJobs.length === 0 ? (
        <div style={{ padding: '40px', textAlign: 'center', background: 'var(--c-card)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--c-border)' }}>
          <p style={{ margin: 0, color: 'var(--c-text-muted)' }}>
            {search ? 'Niciun rezultat gasit.' : 'Nu exista joburi inregistrate.'}
          </p>
        </div>
      ) : (
        <div className="admin-table">
          <div className="admin-table__header">
            <div className="admin-table__col" style={{ flex: 2.5 }}>Job</div>
            <div className="admin-table__col" style={{ flex: 1.5 }}>Companie</div>
            <div className="admin-table__col" style={{ flex: 1 }}>Locatie</div>
            <div className="admin-table__col" style={{ flex: 1 }}>Postat la</div>
            <div className="admin-table__col" style={{ flex: 0.8 }}>Status</div>
            <div className="admin-table__col" style={{ flex: 1, textAlign: 'right' }}>Actiuni</div>
          </div>
          
          {filteredJobs.map(job => (
            <div key={job.id} className="admin-row">
              <div className="admin-row__main">
                <div className="admin-table__col" style={{ flex: 2.5 }}>
                    <Link to={`/job-board/${job.id}`} className="admin-row__company-link">
                    <strong>{job.title}</strong>
                  </Link>
                  <span className="admin-row__cui">{job.job_type} · {job.experience_level}</span>
                </div>
                <div className="admin-table__col" style={{ flex: 1.5, fontSize: '14px' }}>
                  {job.companies?.name}
                </div>
                <div className="admin-table__col" style={{ flex: 1, fontSize: '14px', color: 'var(--c-text-secondary)' }}>
                  {job.work_mode === 'hybrid' ? 'Hybrid' : job.work_mode === 'remote' || job.is_remote ? 'Remote' : 'On-site'} · {[job.city, job.country].filter(Boolean).join(', ') || (job.work_mode === 'remote' || job.is_remote ? 'Oriunde' : 'Locație nespecificată')}
                </div>
                <div className="admin-table__col" style={{ flex: 1, fontSize: '13px', color: 'var(--c-text-muted)' }}>
                  {formatDate(job.created_at)}
                </div>
                <div className="admin-table__col" style={{ flex: 0.8 }}>
                  <span className={`status-badge status-badge--${job.status === 'activ' ? 'verified' : 'rejected'}`}>
                    {job.status === 'activ' ? 'Activ' : 'Suspendat'}
                  </span>
                </div>
                <div className="admin-table__col" style={{ flex: 1 }}>
                  <div className="admin-actions">
                    {job.status === 'activ' ? (
                      <button
                        className="admin-actions__btn admin-actions__btn--reject"
                        onClick={() => handleUpdateStatus(job.id, 'suspendat')}
                      >
                        Suspenda
                      </button>
                    ) : (
                      <button
                        className="admin-actions__btn admin-actions__btn--approve"
                        onClick={() => handleUpdateStatus(job.id, 'activ')}
                      >
                        Activeaza
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
