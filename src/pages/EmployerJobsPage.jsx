import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'

export default function EmployerJobsPage() {
  const { profile } = useAuth()
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchJobs() {
      // Deoarece RLS ne protejează, selectăm direct toate joburile noastre
      const { data, error } = await supabase
        .from('jobs')
        .select(`
          *,
          companies ( name )
        `)
        .order('created_at', { ascending: false })

      // Excludem manual joburile care nu ne aparțin (dacă RLS nu e perfect) sau le luăm doar pe ale noastre
      // Dar RLS ne filtrează deja doar joburile companiilor pe care le deținem.

      if (!error && data) {
        setJobs(data)
      }
      setLoading(false)
    }

    if (profile) fetchJobs()
  }, [profile])

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('ro-RO', {
      day: 'numeric', month: 'long', year: 'numeric'
    })
  }

  if (loading) return <div className="dash-loading">Se încarcă...</div>

  return (
    <div className="dash-layout">
      <div className="dash-main">
        <Link to="/dashboard" className="dash-header-btn">Înapoi la Dashboard</Link>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <h1 className="dash-title" style={{ margin: 0 }}>Anunțurile tale</h1>
          <Link to="/dashboard/jobs/new" className="auth-btn auth-btn--primary" style={{ width: 'auto', padding: '8px 16px' }}>
            + Postează anunț nou
          </Link>
        </div>

        {jobs.length === 0 ? (
          <div className="dash-cta">
            <h2>Nu ai postat niciun anunț încă</h2>
            <p>Găsește candidații potriviți postând un anunț de angajare acum.</p>
          </div>
        ) : (
          <div className="admin-table">
            <div className="admin-table__header">
              <div className="admin-table__col" style={{ flex: 2 }}>Titlu Job</div>
              <div className="admin-table__col" style={{ flex: 1.5 }}>Companie</div>
              <div className="admin-table__col" style={{ flex: 1 }}>Tip</div>
              <div className="admin-table__col" style={{ flex: 1 }}>Dată Postare</div>
              <div className="admin-table__col" style={{ flex: 1 }}>Status</div>
              <div className="admin-table__col" style={{ flex: 1 }}>Acțiuni</div>
            </div>
            
            {jobs.map(job => (
              <div key={job.id} className="admin-row">
                <div className="admin-table__col" style={{ flex: 2 }}>
                  <strong>{job.title}</strong>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                    {job.work_mode === 'hybrid' ? 'Hybrid' : job.work_mode === 'remote' || job.is_remote ? 'Remote' : 'On-site'} · {[job.city, job.country].filter(Boolean).join(', ') || (job.work_mode === 'remote' || job.is_remote ? 'Oriunde' : 'Locație nespecificată')}
                  </div>
                </div>
                <div className="admin-table__col" style={{ flex: 1.5 }}>
                  {job.companies?.name}
                </div>
                <div className="admin-table__col" style={{ flex: 1 }}>
                  <span style={{ fontSize: '13px', padding: '2px 8px', background: '#f1f5f9', borderRadius: '12px' }}>
                    {job.job_type}
                  </span>
                </div>
                <div className="admin-table__col" style={{ flex: 1, fontSize: '13px' }}>
                  {formatDate(job.created_at)}
                </div>
                <div className="admin-table__col" style={{ flex: 1 }}>
                  <span className={`status-badge status-badge--${job.status === 'activ' ? 'verified' : job.status === 'suspendat' ? 'rejected' : 'suspended'}`}>
                    {job.status}
                  </span>
                </div>
                <div className="admin-table__col" style={{ flex: 1 }}>
                  <Link to={`/dashboard/jobs/${job.id}/applications`} style={{ fontSize: '13px', color: 'var(--c-accent)', fontWeight: '600', textDecoration: 'none' }}>
                    Vezi Aplicații
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
