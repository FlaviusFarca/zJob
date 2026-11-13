import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../lib/AuthProvider'
import FavoriteStar from '../components/FavoriteStar'
import { useTranslation } from 'react-i18next'

export default function SavedJobsPage() {
  const { profile } = useAuth()
  const { t } = useTranslation()
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchSavedJobs()
  }, [])

  async function fetchSavedJobs() {
    setLoading(true)
    
    // Selectam din saved_jobs si facem inner join cu jobs si companies
    const { data, error } = await supabase
      .from('saved_jobs')
      .select(`
        job_id,
        created_at,
        jobs:job_id (
          id, title, city, country, is_remote, work_mode, experience_level, job_type, salary_min, salary_max, description, status,
          companies:company_id (name)
        )
      `)
      .eq('candidate_id', profile.id)
      .order('created_at', { ascending: false })

    if (!error && data) {
      // Extragem obiectul jobs direct
      const formattedJobs = data.map(item => item.jobs).filter(j => j !== null)
      setJobs(formattedJobs)
    }
    
    setLoading(false)
  }

  const handleUnsave = async (e, jobId) => {
    e.preventDefault()
    e.stopPropagation()

    const { error } = await supabase.from('saved_jobs').delete().match({ candidate_id: profile.id, job_id: jobId })
    if (!error) {
      setJobs(jobs.filter(j => j.id !== jobId))
    }
  }

  return (
    <div className="dash-layout">
      <main className="dash-main">
        <div style={{ maxWidth: '800px', margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <h1 style={{ margin: 0, fontSize: '24px', color: '#0f172a' }}>{t('savedJobs.title')}</h1>
            <span style={{ fontSize: '14px', background: 'var(--c-accent)', color: '#fff', padding: '4px 12px', borderRadius: '99px' }}>
              {t('savedJobs.count', { count: jobs.length })}
            </span>
          </div>

          {loading ? (
            <div className="page-loader" style={{ minHeight: '200px' }}>
              <div className="page-loader__spinner" />
            </div>
          ) : jobs.length === 0 ? (
            <div style={{ padding: '60px 20px', textAlign: 'center', background: '#fff', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
              <FavoriteStar size={42} />
              <h3 style={{ margin: '16px 0 8px', color: '#1e293b' }}>{t('savedJobs.empty_title')}</h3>
              <p style={{ color: '#64748b', marginBottom: '24px' }}>{t('savedJobs.empty_copy')}</p>
                <Link to="/job-board" style={{ padding: '10px 20px', background: 'var(--c-accent)', color: '#fff', borderRadius: '8px', textDecoration: 'none', fontWeight: 600 }}>
                {t('savedJobs.browse_jobs')}
              </Link>
            </div>
          ) : (
            <div className="jb-grid" style={{ gridTemplateColumns: '1fr' }}>
              {jobs.map(job => (
                <article key={job.id} className="jb-card jb-card--saved">
                  <Link to={`/job-board/${job.id}`} className="jb-card__link">
                    <div className="jb-card__header">
                      <div>
                        <h2 className="jb-card__title" style={{ margin: '0 0 4px', fontSize: '18px', color: '#0f172a' }}>
                          {job.title}
                          {job.status !== 'activ' && <span style={{ marginLeft: '8px', fontSize: '12px', background: '#fee2e2', color: '#dc2626', padding: '2px 8px', borderRadius: '4px' }}>{t('savedJobs.inactive')}</span>}
                        </h2>
                        <div className="jb-card__company" style={{ fontSize: '15px', color: '#475569', fontWeight: 500 }}>
                          {job.companies?.name}
                        </div>
                      </div>
                    </div>

                    <div className="jb-card__meta">
                      <span className="jb-card__work-mode">{job.work_mode === 'hybrid' ? t('jobBoard.hybrid') : job.work_mode === 'remote' || job.is_remote ? t('jobBoard.remote') : t('jobBoard.on_site')}</span>
                      <span>{[job.city, job.country].filter(Boolean).join(', ') || (job.work_mode === 'remote' || job.is_remote ? t('jobBoard.anywhere') : t('jobBoard.location_unspecified'))}</span>
                      <span>{job.experience_level === 'fara experienta' ? t('jobBoard.no_experience') : job.experience_level === 'entry' ? t('jobBoard.entry') : job.experience_level === 'mid' ? t('jobBoard.mid') : job.experience_level === 'senior' ? t('jobBoard.senior') : job.experience_level === 'executiv' ? t('jobBoard.executive') : job.experience_level}</span>
                      <span>{job.job_type}</span>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={(e) => handleUnsave(e, job.id)}
                    className="jb-card__favorite jb-card__favorite--saved"
                    aria-label={t('jobDetail.remove_saved')}
                    title={t('jobDetail.remove_saved')}
                  >
                    <FavoriteStar filled />
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
