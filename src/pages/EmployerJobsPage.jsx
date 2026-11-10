import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'

export default function EmployerJobsPage() {
  const { profile } = useAuth()
  const { t, i18n } = useTranslation()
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
    return new Date(dateStr).toLocaleDateString(i18n.resolvedLanguage?.startsWith('en') ? 'en-GB' : 'ro-RO', {
      day: 'numeric', month: 'long', year: 'numeric'
    })
  }

  if (loading) return <div className="dash-loading">{t('employerJobs.loading')}</div>

  return (
    <div className="dash-layout">
      <div className="dash-main">
        <Link to="/dashboard" className="dash-header-btn">{t('employerJobs.back_dashboard')}</Link>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <h1 className="dash-title" style={{ margin: 0 }}>{t('employerJobs.title')}</h1>
          <Link to="/dashboard/jobs/new" className="auth-btn auth-btn--primary" style={{ width: 'auto', padding: '8px 16px' }}>
            + {t('employerJobs.post_new')}
          </Link>
        </div>

        {jobs.length === 0 ? (
          <div className="dash-cta">
            <h2>{t('employerJobs.empty_title')}</h2>
            <p>{t('employerJobs.empty_copy')}</p>
          </div>
        ) : (
          <div className="admin-table">
            <div className="admin-table__header">
              <div className="admin-table__col" style={{ flex: 2 }}>{t('employerJobs.job_title')}</div>
              <div className="admin-table__col" style={{ flex: 1.5 }}>{t('employerJobs.company')}</div>
              <div className="admin-table__col" style={{ flex: 1 }}>{t('employerJobs.type')}</div>
              <div className="admin-table__col" style={{ flex: 1 }}>{t('employerJobs.posted_date')}</div>
              <div className="admin-table__col" style={{ flex: 1 }}>{t('employerJobs.status')}</div>
              <div className="admin-table__col" style={{ flex: 1 }}>{t('employerJobs.actions')}</div>
            </div>
            
            {jobs.map(job => (
              <div key={job.id} className="admin-row">
                <div className="admin-table__col" style={{ flex: 2 }}>
                  <strong>{job.title}</strong>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                    {job.work_mode === 'hybrid' ? t('jobBoard.hybrid') : job.work_mode === 'remote' || job.is_remote ? t('jobBoard.remote') : t('jobBoard.on_site')} · {[job.city, job.country].filter(Boolean).join(', ') || (job.work_mode === 'remote' || job.is_remote ? t('jobBoard.anywhere') : t('jobBoard.location_unspecified'))}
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
                    {job.status === 'activ' ? t('employerJobs.active') : job.status === 'suspendat' ? t('employerJobs.suspended') : t('employerJobs.pending')}
                  </span>
                </div>
                <div className="admin-table__col" style={{ flex: 1 }}>
                  <Link to={`/dashboard/jobs/${job.id}/applications`} style={{ fontSize: '13px', color: 'var(--c-accent)', fontWeight: '600', textDecoration: 'none' }}>
                    {t('employerJobs.view_applications')}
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
