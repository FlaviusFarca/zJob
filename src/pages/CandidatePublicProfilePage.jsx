import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { supabase } from '../lib/supabaseClient'
import { toSafeHttpUrl } from '../lib/profileHelpers'

export default function CandidatePublicProfilePage() {
  const { id } = useParams()
  const { t } = useTranslation()
  const [candidate, setCandidate] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadProfile() {
      setLoading(true)
      const { data } = await supabase
        .rpc('get_public_profile_by_id', { p_id: id })
        .maybeSingle()

      setCandidate(data || null)
      setLoading(false)
    }
    if (id) loadProfile()
  }, [id])

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#f4f7fa', padding: '32px 16px' }}>
        <div style={{ maxWidth: '780px', margin: '0 auto', padding: '40px 24px', textAlign: 'center', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', color: '#64748b' }}>
          {t('common.loading', { defaultValue: 'Se încarcă...' })}
        </div>
      </div>
    )
  }

  if (!candidate) {
    return (
      <div style={{ minHeight: '100vh', background: '#f4f7fa', padding: '48px 16px' }}>
        <div style={{ maxWidth: '560px', margin: '0 auto', padding: '32px 24px', textAlign: 'center', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <h1 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
            {t('candidatePublic.private_title', { defaultValue: 'Profil privat' })}
          </h1>
          <p style={{ fontSize: '0.9rem', color: '#64748b', marginTop: '8px', lineHeight: 1.6 }}>
            {t('candidatePublic.private_desc', { defaultValue: 'Acest candidat și-a setat profilul ca privat. Poți vedea doar informațiile trimise în aplicația lui.' })}
          </p>
          <Link to="/jobs" style={{ display: 'inline-block', marginTop: '16px', color: '#059669', fontWeight: 600, textDecoration: 'none' }}>
            ← {t('triage.back_to_jobs', { defaultValue: 'Înapoi la anunțuri' })}
          </Link>
        </div>
      </div>
    )
  }

  const fullName = [candidate.first_name, candidate.last_name].filter(Boolean).join(' ') || candidate.username
  const locationText = [candidate.city, candidate.country].filter(Boolean).join(', ')
  const linkedin = toSafeHttpUrl(candidate.linkedin_url)
  const github = toSafeHttpUrl(candidate.github_url)
  const portfolio = toSafeHttpUrl(candidate.portfolio_url)
  const hasLinks = Boolean(linkedin || github || portfolio)

  return (
    <div style={{ minHeight: '100vh', background: '#f4f7fa', padding: '32px 16px 64px' }}>
      <div style={{ maxWidth: '780px', margin: '0 auto' }}>
        <div style={{ marginBottom: '16px' }}>
          <Link to="/jobs" style={{ fontSize: '0.875rem', color: '#475569', fontWeight: 600, textDecoration: 'none' }}>
            ← {t('triage.back_to_jobs', { defaultValue: 'Înapoi la anunțuri' })}
          </Link>
        </div>

        <article style={{ padding: '28px', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <header style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: '20px' }}>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>{fullName}</h1>
            {locationText && (
              <p style={{ color: '#64748b', fontSize: '0.9rem', margin: '6px 0 0' }}>{locationText}</p>
            )}
            {hasLinks && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', marginTop: '12px', fontSize: '0.875rem' }}>
                {linkedin && <a href={linkedin} target="_blank" rel="noopener noreferrer" style={{ color: '#059669', fontWeight: 600, textDecoration: 'none' }}>LinkedIn ↗</a>}
                {github && <a href={github} target="_blank" rel="noopener noreferrer" style={{ color: '#059669', fontWeight: 600, textDecoration: 'none' }}>GitHub ↗</a>}
                {portfolio && <a href={portfolio} target="_blank" rel="noopener noreferrer" style={{ color: '#059669', fontWeight: 600, textDecoration: 'none' }}>{t('profile.portfolio', { defaultValue: 'Portofoliu' })} ↗</a>}
              </div>
            )}
          </header>

          {candidate.about_me && (
            <section style={{ marginTop: '24px' }}>
              <h2 style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#64748b', margin: 0 }}>
                {t('publicProfile.about_me', { defaultValue: 'Despre mine' })}
              </h2>
              <p style={{ marginTop: '8px', color: '#334155', lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>{candidate.about_me}</p>
            </section>
          )}

          {Array.isArray(candidate.skills) && candidate.skills.length > 0 && (
            <section style={{ marginTop: '24px' }}>
              <h2 style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#64748b', margin: 0 }}>
                {t('profile.skills', { defaultValue: 'Competențe' })}
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px' }}>
                {candidate.skills.map((s) => (
                  <span key={s} style={{ padding: '4px 12px', borderRadius: '9999px', background: '#ecfdf5', color: '#047857', fontSize: '0.8rem', fontWeight: 600 }}>
                    {s}
                  </span>
                ))}
              </div>
            </section>
          )}
        </article>
      </div>
    </div>
  )
}
