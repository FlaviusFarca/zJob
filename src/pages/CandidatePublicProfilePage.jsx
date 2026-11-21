import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

export default function CandidatePublicProfilePage() {
  const { id } = useParams()
  const [candidate, setCandidate] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadProfile() {
      setLoading(true)
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', id)
        .eq('is_public', true)
        .maybeSingle()

      setCandidate(data || null)
      setLoading(false)
    }
    if (id) loadProfile()
  }, [id])

  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Loading profile...</div>

  if (!candidate) {
    return (
      <div style={{ maxWidth: '560px', margin: '60px auto', padding: '24px', textAlign: 'center', background: '#fff', borderRadius: '12px', border: '1px solid #e5e7eb' }}>
        <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#111827' }}>Private profile</h2>
        <p style={{ fontSize: '0.88rem', color: '#6b7280', marginTop: '8px' }}>
          This candidate has set their profile to private. You can only view the information submitted in their job application.
        </p>
        <Link to="/jobs" style={{ display: 'inline-block', marginTop: '16px', color: '#059669', fontWeight: 600 }}>
          ← Back to job listings
        </Link>
      </div>
    )
  }

  const fullName = [candidate.first_name, candidate.last_name].filter(Boolean).join(' ') || candidate.username

  return (
    <div style={{ maxWidth: '780px', margin: '32px auto', padding: '24px', background: '#fff', borderRadius: '12px', border: '1px solid #e5e7eb' }}>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#111827' }}>{fullName}</h1>
      <p style={{ color: '#6b7280', fontSize: '0.9rem', marginTop: '4px' }}>
        {[candidate.city, candidate.country].filter(Boolean).join(', ')}
      </p>

      {candidate.about_me && (
        <section style={{ marginTop: '20px' }}>
          <h3 style={{ fontSize: '0.85rem', textTransform: 'uppercase', color: '#6b7280' }}>About</h3>
          <p style={{ marginTop: '6px', color: '#374151', lineHeight: 1.6 }}>{candidate.about_me}</p>
        </section>
      )}

      {Array.isArray(candidate.skills) && candidate.skills.length > 0 && (
        <section style={{ marginTop: '20px' }}>
          <h3 style={{ fontSize: '0.85rem', textTransform: 'uppercase', color: '#6b7280' }}>Skills</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
            {candidate.skills.map((s) => (
              <span key={s} style={{ padding: '4px 10px', borderRadius: '999px', background: '#ecfdf5', color: '#047857', fontSize: '0.8rem', fontWeight: 600 }}>
                {s}
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
