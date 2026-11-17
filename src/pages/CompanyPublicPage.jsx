import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'

export default function CompanyPublicPage() {
  const { id } = useParams()
  const { t } = useTranslation()

  const [company, setCompany] = useState(null)
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    let mounted = true

    async function fetchCompanyAndJobs() {
      setLoading(true)
      const [compRes, jobsRes] = await Promise.all([
        supabase
          .from('companies')
          .select('id, name, address, website, description, domain, is_domain_verified, status')
          .eq('id', id)
          .single(),
        supabase
          .from('jobs')
          .select('id, title, city, country, work_mode, is_remote, job_type, experience_level, salary_min, salary_max, created_at')
          .eq('company_id', id)
          .eq('status', 'activ')
          .order('created_at', { ascending: false }),
      ])

      if (!mounted) return
      setCompany(compRes.error ? null : compRes.data)
      setJobs(jobsRes.error ? [] : jobsRes.data || [])
      setLoading(false)
    }

    fetchCompanyAndJobs()
    return () => { mounted = false }
  }, [id])

  if (loading) {
    return (
      <div style={{ maxWidth: '920px', margin: '0 auto', padding: '48px 24px', textAlign: 'center', color: '#6b7280', fontSize: '0.9rem' }}>
        {t('companyPublic.loading')}
      </div>
    )
  }

  if (!company) {
    return (
      <div style={{ maxWidth: '920px', margin: '0 auto', padding: '48px 24px', textAlign: 'center' }}>
        <p style={{ color: '#374151', fontSize: '1rem', marginBottom: '16px' }}>{t('companyPublic.not_found')}</p>
        <Link to="/job-board" style={{ color: '#059669', fontWeight: 600, textDecoration: 'none' }}>
          ← {t('jobBoard.available_jobs')}
        </Link>
      </div>
    )
  }

  const normalizedWebsite = company.website
    ? /^https?:\/\//i.test(company.website)
      ? company.website
      : `https://${company.website}`
    : null

  return (
    <div style={{ maxWidth: '920px', margin: '0 auto', padding: '32px 24px 72px' }}>
      <div style={{ marginBottom: '18px' }}>
        <Link to="/job-board" style={{ fontSize: '0.85rem', color: '#6b7280', textDecoration: 'none' }}>
          ← {t('jobBoard.available_jobs')}
        </Link>
      </div>

      {/* Header companie */}
      <section
        style={{
          backgroundColor: '#ffffff',
          border: '1px solid #e5e7eb',
          borderRadius: '12px',
          padding: '28px',
          marginBottom: '24px',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '12px',
                backgroundColor: '#ecfdf5',
                color: '#047857',
                fontWeight: 700,
                fontSize: '1.35rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {company.name.charAt(0).toUpperCase()}
            </div>

            <div>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
                <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#111827', margin: 0, letterSpacing: '-0.02em' }}>
                  {company.name}
                </h1>
                {company.is_domain_verified && (
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      padding: '3px 10px',
                      borderRadius: '999px',
                      backgroundColor: '#ecfdf5',
                      color: '#047857',
                      border: '1px solid #a7f3d0',
                    }}
                  >
                    ✓ {t('companyPublic.verified_domain')}
                  </span>
                )}
              </div>

              {company.address && (
                <div style={{ fontSize: '0.875rem', color: '#6b7280', marginTop: '4px' }}>
                  {company.address}
                </div>
              )}
            </div>
          </div>

          {normalizedWebsite && (
            <a
              href={normalizedWebsite}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 16px',
                borderRadius: '8px',
                border: '1px solid #d1d5db',
                backgroundColor: '#ffffff',
                color: '#111827',
                fontSize: '0.85rem',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              {t('companyPublic.visit_website')} ↗
            </a>
          )}
        </div>

        {company.description && (
          <div style={{ marginTop: '22px', paddingTop: '20px', borderTop: '1px solid #f3f4f6' }}>
            <h2 style={{ fontSize: '0.875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#6b7280', margin: '0 0 8px' }}>
              {t('companyPublic.about_title')}
            </h2>
            <p style={{ fontSize: '0.925rem', color: '#374151', lineHeight: 1.65, margin: 0, whiteSpace: 'pre-line' }}>
              {company.description}
            </p>
          </div>
        )}
      </section>

      {/* Poziții deschise */}
      <section>
        <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#111827', margin: '0 0 14px' }}>
          {t('companyPublic.open_roles', { count: jobs.length })}
        </h2>

        {jobs.length === 0 ? (
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '10px', padding: '28px', textAlign: 'center', color: '#6b7280', fontSize: '0.9rem' }}>
            {t('companyPublic.no_open_roles')}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {jobs.map((job) => {
              const loc =
                [job.city, job.country].filter(Boolean).join(', ') ||
                (job.work_mode === 'remote' || job.is_remote ? t('jobBoard.anywhere') : t('jobBoard.location_unspecified'))
              const salary =
                job.salary_min && job.salary_max
                  ? `${job.salary_min.toLocaleString()} – ${job.salary_max.toLocaleString()} RON`
                  : job.salary_min
                    ? `${t('jobBoard.from')} ${job.salary_min.toLocaleString()} RON`
                    : job.salary_max
                      ? `${t('jobBoard.up_to')} ${job.salary_max.toLocaleString()} RON`
                      : null

              return (
                <Link
                  key={job.id}
                  to={`/job-board/${job.id}`}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    backgroundColor: '#ffffff',
                    border: '1px solid #e5e7eb',
                    borderRadius: '10px',
                    padding: '18px 20px',
                    textDecoration: 'none',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '1rem', fontWeight: 700, color: '#111827', marginBottom: '4px' }}>
                      {job.title}
                    </div>
                    <div style={{ fontSize: '0.825rem', color: '#6b7280' }}>
                      {loc} · {job.job_type}
                    </div>
                  </div>
                  {salary && (
                    <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#047857' }}>
                      {salary}
                    </span>
                  )}
                </Link>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}