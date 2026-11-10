import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'

function formatProfileMonth(value, language) {
  if (!value) return '?'
  const [year, month] = value.split('-').map(Number)
  if (!year || !month) return value
  return new Date(year, month - 1, 1).toLocaleDateString(language === 'en' ? 'en-GB' : 'ro-RO', { month: 'long', year: 'numeric' })
}

export default function PublicProfilePage() {
  const { username } = useParams()
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage?.split('-')[0] || 'ro'
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    async function fetchPublicProfile() {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('username', username)
        .single()

      if (error || !data) {
        setError(true)
      } else {
        setProfile(data)
      }
      setLoading(false)
    }

    fetchPublicProfile()
  }, [username])

  if (loading) {
    return (
      <div className="page-loader">
        <div className="page-loader__spinner" />
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
        <div style={{ textAlign: 'center', background: '#fff', padding: '40px', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
          <h1 style={{ fontSize: '24px', color: '#0f172a', marginBottom: '8px' }}>{t('publicProfile.not_found')}</h1>
          <p style={{ color: '#64748b', marginBottom: '24px' }}>{t('publicProfile.not_found_copy')}</p>
          <Link to="/" className="auth-btn auth-btn--primary">{t('publicProfile.back_home')}</Link>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', padding: '40px 20px', fontFamily: '"Inter", sans-serif' }}>
      <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        {/* Header CTA for zJob */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <Link to="/" style={{ fontSize: '24px', fontWeight: 800, color: 'var(--c-dark)', textDecoration: 'none', letterSpacing: '-0.5px' }}>
            zJob
          </Link>
          <Link to="/auth" className="auth-btn auth-btn--secondary" style={{ width: 'auto', padding: '8px 16px', fontSize: '14px' }}>
            {t('publicProfile.create_account')}
          </Link>
        </div>

        <div style={{ background: '#fff', borderRadius: '16px', padding: '40px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0' }}>
          {/* Header */}
          <div style={{ display: 'flex', gap: '24px', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '32px', marginBottom: '32px' }}>
            <div style={{ width: '100px', height: '100px', borderRadius: '50%', background: 'linear-gradient(135deg, var(--c-accent), #34d399)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '40px', fontWeight: 700 }}>
              {`${profile.first_name?.[0] || ''}${profile.last_name?.[0] || ''}`.toUpperCase() || 'C'}
            </div>
            <div>
              <h1 style={{ fontSize: '36px', color: '#0f172a', margin: '0 0 8px', fontWeight: 800 }}>
                {profile.first_name} {profile.last_name}
              </h1>
              <div style={{ fontSize: '18px', color: 'var(--c-accent)', fontWeight: 600 }}>
                {profile.experience_level === 'senior' ? t('publicProfile.senior') : 
                 profile.experience_level === 'mid' ? t('publicProfile.mid') :
                 profile.experience_level === 'entry' ? t('publicProfile.entry') :
                 profile.experience_level === 'fara experienta' ? t('publicProfile.no_experience') :
                 t('publicProfile.professional')}
              </div>
            </div>
          </div>

          {/* About Me */}
          {profile.about_me && (
            <div style={{ marginBottom: '40px' }}>
              <h2 style={{ fontSize: '20px', color: '#1e293b', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>👋</span> {t('publicProfile.about_me')}
              </h2>
              <div style={{ fontSize: '16px', color: '#475569', lineHeight: '1.8', whiteSpace: 'pre-wrap' }}>
                {profile.about_me}
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '40px' }}>
            {/* Skills & Languages */}
            <div>
              {profile.skills && profile.skills.length > 0 && (
                <div style={{ marginBottom: '32px' }}>
                  <h2 style={{ fontSize: '18px', color: '#1e293b', marginBottom: '16px', borderBottom: '2px solid #f1f5f9', paddingBottom: '8px' }}>{t('profile.skills')}</h2>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {profile.skills.map((skill, i) => (
                      <span key={i} style={{ background: '#f1f5f9', color: '#334155', padding: '6px 12px', borderRadius: '6px', fontSize: '14px', fontWeight: 500 }}>
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {profile.languages && profile.languages.length > 0 && (
                <div style={{ marginBottom: '32px' }}>
                  <h2 style={{ fontSize: '18px', color: '#1e293b', marginBottom: '16px', borderBottom: '2px solid #f1f5f9', paddingBottom: '8px' }}>{t('profile.languages')}</h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {profile.languages.map((lang, i) => (
                      <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', padding: '10px 16px', borderRadius: '8px' }}>
                        <span style={{ fontWeight: 600, color: '#0f172a' }}>{lang.language}</span>
                        <span style={{ color: 'var(--c-accent)', fontSize: '14px', fontWeight: 500 }}>{lang.level || lang.proficiency}</span>
                        {lang.certificate_url && <a href={lang.certificate_url} target="_blank" rel="noopener noreferrer" style={{ color: '#087c59', fontSize: '12px', marginTop: '4px' }}>{t('profile.view_certificate')}</a>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Experience & Education */}
            <div>
              {profile.work_experience && profile.work_experience.length > 0 && (
                <div style={{ marginBottom: '32px' }}>
                  <h2 style={{ fontSize: '18px', color: '#1e293b', marginBottom: '16px', borderBottom: '2px solid #f1f5f9', paddingBottom: '8px' }}>{t('profile.nav.experience')}</h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    {profile.work_experience.map((exp, i) => (
                      <div key={i} style={{ position: 'relative', paddingLeft: '16px', borderLeft: '2px solid #e2e8f0' }}>
                        <div style={{ position: 'absolute', left: '-5px', top: '6px', width: '8px', height: '8px', background: 'var(--c-accent)', borderRadius: '50%' }}></div>
                        <h3 style={{ margin: '0 0 4px', fontSize: '16px', color: '#0f172a' }}>{exp.role || exp.position}</h3>
                        <div style={{ color: '#475569', fontSize: '14px', fontWeight: 500, marginBottom: '4px' }}>{exp.company}</div>
                        <div style={{ color: '#94a3b8', fontSize: '13px', marginBottom: '8px' }}>{formatProfileMonth(exp.start_date || exp.startDate, language)} - {(exp.is_current === true || (exp.is_current === undefined && !(exp.end_date || exp.endDate))) ? t('profile.present') : formatProfileMonth(exp.end_date || exp.endDate, language)}</div>
                        {exp.description && <p style={{ margin: 0, color: '#475569', fontSize: '14px', lineHeight: '1.6' }}>{exp.description}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {profile.education && profile.education.length > 0 && (
                <div style={{ marginBottom: '32px' }}>
                  <h2 style={{ fontSize: '18px', color: '#1e293b', marginBottom: '16px', borderBottom: '2px solid #f1f5f9', paddingBottom: '8px' }}>{t('profile.nav.education')}</h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    {profile.education.map((edu, i) => (
                      <div key={i} style={{ position: 'relative', paddingLeft: '16px', borderLeft: '2px solid #e2e8f0' }}>
                        <div style={{ position: 'absolute', left: '-5px', top: '6px', width: '8px', height: '8px', background: '#3b82f6', borderRadius: '50%' }}></div>
                        <h3 style={{ margin: '0 0 4px', fontSize: '16px', color: '#0f172a' }}>{edu.degree}</h3>
                        <div style={{ color: '#475569', fontSize: '14px', fontWeight: 500, marginBottom: '4px' }}>{edu.school || edu.institution}</div>
                        <div style={{ color: '#94a3b8', fontSize: '13px' }}>{edu.start_year || edu.startDate || '?'} - {edu.end_year || edu.endDate || '?'}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {profile.certifications?.length > 0 && (
            <div style={{ marginTop: '32px' }}>
              <h2 style={{ fontSize: '18px', color: '#1e293b', marginBottom: '16px', borderBottom: '2px solid #f1f5f9', paddingBottom: '8px' }}>{t('profile.nav.certifications')}</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                {profile.certifications.map((cert, i) => (
                  <div key={i} style={{ padding: '14px 16px', border: '1px solid #e2e8f0', borderRadius: '9px', background: '#f8fafc' }}>
                    <strong style={{ color: '#0f172a' }}>{cert.name}</strong>
                    <div style={{ marginTop: '4px', color: '#64748b', fontSize: '13px' }}>{cert.issuer}{cert.year ? ` · ${cert.year}` : ''}</div>
                    {cert.certificate_url && <a href={cert.certificate_url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: '8px', color: '#087c59', fontSize: '13px' }}>{t('profile.view_certificate')}</a>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {profile.projects?.length > 0 && (
            <div style={{ marginTop: '32px' }}>
              <h2 style={{ fontSize: '18px', color: '#1e293b', marginBottom: '16px', borderBottom: '2px solid #f1f5f9', paddingBottom: '8px' }}>{t('profile.nav.projects')}</h2>
              <div style={{ display: 'grid', gap: '12px' }}>
                {profile.projects.map((project, i) => (
                  <div key={i} style={{ padding: '14px 16px', border: '1px solid #e2e8f0', borderRadius: '9px', background: '#f8fafc' }}>
                    <strong style={{ color: '#0f172a' }}>{project.title}</strong>
                    {(project.start_date || project.end_date || project.is_ongoing) && <div style={{ marginTop: '3px', color: '#64748b', fontSize: '13px' }}>{formatProfileMonth(project.start_date, language)} – {project.is_ongoing ? t('profile.ongoing') : formatProfileMonth(project.end_date, language)}</div>}
                    {project.technologies && <div style={{ marginTop: '4px', color: '#64748b', fontSize: '13px' }}>{project.technologies}</div>}
                    {project.link && <a href={project.link} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: '6px', color: '#087c59', fontSize: '13px' }}>{t('publicProfile.open_project')}</a>}
                    {project.description && <p style={{ margin: '8px 0 0', color: '#475569', fontSize: '14px', lineHeight: 1.6 }}>{project.description}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
