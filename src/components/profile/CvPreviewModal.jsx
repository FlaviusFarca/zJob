import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { formatMonth, getEducationLevelLabel, toSafeHttpUrl } from '../../lib/profileHelpers'

export default function CvPreviewModal({
  open,
  onClose,
  firstName,
  lastName,
  city,
  country,
  phone,
  availability,
  linkedinUrl,
  githubUrl,
  portfolioUrl,
  aboutMe,
  skills,
  workExperience,
  education,
  projects,
  certifications,
  languages,
  language,
}) {
  const { t } = useTranslation()

  useEffect(() => {
    if (!open) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  const availabilityLabels = {
    imediat: t('profile.avail_immediate', { defaultValue: 'Disponibil imediat' }),
    '2_saptamani': t('profile.avail_2_weeks', { defaultValue: 'Preaviz 2 săptămâni' }),
    '30_zile': t('profile.avail_30_days', { defaultValue: 'Preaviz 30 zile' }),
    explorez: t('profile.avail_exploring', { defaultValue: 'Deschis la oferte' }),
  }

  const locationText = [city, country].filter(Boolean).join(', ')

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 200, overflowY: 'auto', padding: '40px 20px' }}
      onClick={onClose}
    >
      <style>{`
  @media print {
    body * {
      visibility: hidden !important;
    }
    #cv-preview-content,
    #cv-preview-content * {
      visibility: visible !important;
    }
    #cv-preview-content {
      position: absolute !important;
      left: 0 !important;
      top: 0 !important;
      width: 100% !important;
      max-width: 100% !important;
      margin: 0 !important;
      padding: 20px 28px !important;
      border-radius: 0 !important;
      box-shadow: none !important;
    }
    .cv-preview-no-print {
      display: none !important;
    }
  }
`}</style>
      <div
        style={{ background: '#fff', maxWidth: '720px', margin: '0 auto', borderRadius: '16px', padding: '48px', position: 'relative', fontFamily: 'Georgia, serif' }}
        id="cv-preview-content"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cv-preview-no-print" style={{ position: 'absolute', top: '16px', right: '16px', display: 'flex', gap: '8px' }}>
          <button
            type="button"
            onClick={() => window.print()}
            style={{ background: 'var(--c-accent)', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, fontSize: '13px' }}
          >
            {t('profile.export_pdf')}
          </button>
          <button
            type="button"
            onClick={onClose}
            style={{ background: '#f1f5f9', color: '#475569', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, fontSize: '13px' }}
          >
            × {t('profile.close')}
          </button>
        </div>

        <div style={{ borderBottom: '2px solid #0f172a', paddingBottom: '24px', marginBottom: '32px' }}>
          <h1 style={{ margin: '0 0 8px', fontSize: '32px', color: '#0f172a', fontFamily: 'Georgia, serif' }}>
            {firstName} {lastName}
          </h1>

          {(locationText || phone || availability) && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '13px', color: '#475569', fontFamily: 'Arial, sans-serif', marginBottom: '10px' }}>
              {locationText && <span>{locationText}</span>}
              {phone && <span>• {phone}</span>}
              {availability && availabilityLabels[availability] && <span>• {availabilityLabels[availability]}</span>}
            </div>
          )}

          {(linkedinUrl || githubUrl || portfolioUrl) && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '13px', fontFamily: 'Arial, sans-serif', marginBottom: '12px' }}>
              {toSafeHttpUrl(linkedinUrl) && <a href={toSafeHttpUrl(linkedinUrl)} target="_blank" rel="noopener noreferrer" style={{ color: '#087c59' }}>LinkedIn</a>}
              {toSafeHttpUrl(githubUrl) && <a href={toSafeHttpUrl(githubUrl)} target="_blank" rel="noopener noreferrer" style={{ color: '#087c59' }}>GitHub</a>}
              {toSafeHttpUrl(portfolioUrl) && <a href={toSafeHttpUrl(portfolioUrl)} target="_blank" rel="noopener noreferrer" style={{ color: '#087c59' }}>{t('profile.portfolio', { defaultValue: 'Portofoliu' })}</a>}
            </div>
          )}

          {aboutMe && <p style={{ margin: 0, fontSize: '15px', color: '#475569', lineHeight: 1.7 }}>{aboutMe}</p>}
        </div>

        {skills.length > 0 && (
          <div style={{ marginBottom: '28px' }}>
            <h2 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b', margin: '0 0 12px', fontFamily: 'Arial, sans-serif' }}>
              {t('profile.skills')}
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {skills.map((s, i) => (
                <span key={i} style={{ padding: '4px 12px', background: '#f1f5f9', borderRadius: '4px', fontSize: '13px', fontFamily: 'Arial, sans-serif' }}>{s}</span>
              ))}
            </div>
          </div>
        )}

        {workExperience.length > 0 && (
          <div style={{ marginBottom: '28px' }}>
            <h2 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b', margin: '0 0 16px', fontFamily: 'Arial, sans-serif' }}>
              {t('profile.nav.experience')}
            </h2>
            {workExperience.map((w, i) => (
              <div key={i} style={{ marginBottom: '20px', paddingLeft: '16px', borderLeft: '3px solid #e2e8f0' }}>
                <div style={{ fontWeight: 700, fontSize: '16px', color: '#0f172a' }}>{w.role}</div>
                <div style={{ fontSize: '14px', color: '#475569', margin: '2px 0 6px', fontFamily: 'Arial, sans-serif' }}>
                  {w.company} &bull; {formatMonth(w.start_date, language) || '?'} &mdash;{' '}
                  {w.is_current === true || (w.is_current === undefined && !w.end_date)
                    ? t('profile.present')
                    : formatMonth(w.end_date, language) || '?'}
                </div>
                {w.description && <p style={{ margin: 0, fontSize: '14px', color: '#64748b', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{w.description}</p>}
              </div>
            ))}
          </div>
        )}

        {education.length > 0 && (
          <div style={{ marginBottom: '28px' }}>
            <h2 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b', margin: '0 0 16px', fontFamily: 'Arial, sans-serif' }}>
              {t('profile.nav.education')}
            </h2>
            {education.map((e, i) => {
              const levelLabel = getEducationLevelLabel(e.level, t)
              return (
                <div key={i} style={{ marginBottom: '16px', paddingLeft: '16px', borderLeft: '3px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, fontSize: '16px', color: '#0f172a' }}>{e.degree || e.school}</span>
                    {levelLabel && (
                      <span className="edu-level-badge">{levelLabel}</span>
                    )}
                  </div>
                  <div style={{ fontSize: '14px', color: '#475569', fontFamily: 'Arial, sans-serif' }}>
                    {[e.degree ? e.school : '', `${e.start_year || '?'} — ${e.end_year || '?'}`].filter(Boolean).join(' • ')}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {projects.length > 0 && (
          <div style={{ marginBottom: '28px' }}>
            <h2 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b', margin: '0 0 16px', fontFamily: 'Arial, sans-serif' }}>
              {t('profile.nav.projects')}
            </h2>
            {projects.map((p, i) => (
              <div key={i} style={{ marginBottom: '16px', paddingLeft: '16px', borderLeft: '3px solid #e2e8f0' }}>
                <div style={{ fontWeight: 700, fontSize: '16px', color: '#0f172a' }}>{p.title}</div>
                {(p.start_date || p.end_date || p.is_ongoing) && (
                  <div style={{ fontSize: '13px', color: '#64748b', fontFamily: 'Arial, sans-serif', margin: '2px 0' }}>
                    {formatMonth(p.start_date, language) || '?'} &mdash; {p.is_ongoing ? t('profile.ongoing') : formatMonth(p.end_date, language) || '?'}
                  </div>
                )}
                {p.technologies && <div style={{ fontSize: '13px', color: '#64748b', fontFamily: 'Arial, sans-serif', margin: '2px 0' }}>{p.technologies}</div>}
                {toSafeHttpUrl(p.link) && <a href={toSafeHttpUrl(p.link)} target="_blank" rel="noopener noreferrer" style={{ fontSize: '13px', color: '#3b82f6', fontFamily: 'Arial, sans-serif' }}>{p.link}</a>}
                {p.description && <p style={{ margin: '6px 0 0', fontSize: '14px', color: '#64748b', lineHeight: 1.6 }}>{p.description}</p>}
              </div>
            ))}
          </div>
        )}

        {certifications.length > 0 && (
          <div style={{ marginBottom: '28px' }}>
            <h2 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b', margin: '0 0 16px', fontFamily: 'Arial, sans-serif' }}>
              {t('profile.nav.certifications')}
            </h2>
            {certifications.map((c, i) => (
              <div key={i} style={{ marginBottom: '10px', fontFamily: 'Arial, sans-serif' }}>
                <span style={{ fontWeight: 600, fontSize: '15px', color: '#0f172a' }}>{c.name}</span>
                <span style={{ fontSize: '13px', color: '#475569', marginLeft: '8px' }}>&mdash; {c.issuer}{c.year ? `, ${c.year}` : ''}</span>
                {toSafeHttpUrl(c.certificate_url) && (
                  <a href={toSafeHttpUrl(c.certificate_url)} target="_blank" rel="noopener noreferrer" style={{ display: 'block', fontSize: '13px', color: '#087c59', marginTop: '3px' }}>
                    {t('profile.view_certificate')}
                  </a>
                )}
              </div>
            ))}
          </div>
        )}

        {languages.length > 0 && (
          <div>
            <h2 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b', margin: '0 0 12px', fontFamily: 'Arial, sans-serif' }}>
              {t('profile.languages')}
            </h2>
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              {languages.map((l, i) => (
                <span key={i} style={{ fontSize: '14px', fontFamily: 'Arial, sans-serif', color: '#334155' }}>
                  <strong>{l.language}</strong> &mdash; {l.level}
                  {toSafeHttpUrl(l.certificate_url) && (
                    <a href={toSafeHttpUrl(l.certificate_url)} target="_blank" rel="noopener noreferrer" style={{ marginLeft: '8px', color: '#087c59' }}>
                      {t('profile.certificate')}
                    </a>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}