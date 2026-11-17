import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useAuth } from '../../lib/AuthProvider'
import { useTranslation } from 'react-i18next'

export default function CompanyTeamPanel({ company, onCodeUpdated }) {
  const { user } = useAuth()
  const { t } = useTranslation()

  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [inviteCode, setInviteCode] = useState(company?.invite_code || '')
  const [copied, setCopied] = useState(false)
  const [regenerating, setRegenerating] = useState(false)

  useEffect(() => {
    setInviteCode(company?.invite_code || '')
  }, [company?.invite_code])

  useEffect(() => {
    if (!company?.id) return
    let mounted = true

    async function loadTeam() {
      setLoading(true)
      const { data, error } = await supabase.rpc('get_company_team', {
        p_company_id: company.id,
      })
      if (mounted && !error) {
        setMembers(data || [])
      }
      if (mounted) setLoading(false)
    }

    loadTeam()
    return () => { mounted = false }
  }, [company?.id])

  const currentMember = members.find((m) => m.user_id === user?.id)
  const isAdmin = currentMember?.role === 'admin' || company?.owner_id === user?.id

  const handleCopy = async () => {
    if (!inviteCode) return
    await navigator.clipboard.writeText(inviteCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleRegenerate = async () => {
    if (!isAdmin || regenerating) return
    setRegenerating(true)
    const { data, error } = await supabase.rpc('regenerate_company_invite_code', {
      p_company_id: company.id,
    })
    if (!error && data) {
      setInviteCode(data)
      onCodeUpdated?.(data)
    }
    setRegenerating(false)
  }

  const handleRemoveMember = async (targetUserId) => {
    if (!window.confirm(t('companyTeam.confirm_remove'))) return
    const { error } = await supabase
      .from('company_members')
      .delete()
      .eq('company_id', company.id)
      .eq('user_id', targetUserId)

    if (!error) {
      setMembers((prev) => prev.filter((m) => m.user_id !== targetUserId))
    }
  }

  return (
    <div style={{ border: '1px solid #e5e7eb', borderRadius: '10px', backgroundColor: '#ffffff', padding: '22px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '14px', marginBottom: '18px' }}>
        <div>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#111827', margin: '0 0 4px' }}>
            {t('companyTeam.title')}
          </h3>
          <p style={{ fontSize: '0.85rem', color: '#6b7280', margin: 0 }}>
            {t('companyTeam.subtitle')}
          </p>
        </div>

        {inviteCode && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: '8px', padding: '6px 10px' }}>
            <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>{t('companyTeam.invite_code')}:</span>
            <code style={{ fontWeight: 700, fontSize: '0.85rem', color: '#111827', letterSpacing: '0.06em' }}>{inviteCode}</code>
            <button type="button" onClick={handleCopy} style={miniBtnStyle}>
              {copied ? t('companyTeam.copied') : t('companyTeam.copy_code')}
            </button>
            {isAdmin && (
              <button type="button" onClick={handleRegenerate} disabled={regenerating} style={miniBtnStyle}>
                {t('companyTeam.regenerate_code')}
              </button>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <p style={{ fontSize: '0.875rem', color: '#6b7280', margin: 0 }}>...</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {members.map((m) => {
            const name = [m.first_name, m.last_name].filter(Boolean).join(' ') || m.email || '—'
            const isSelf = m.user_id === user?.id
            return (
              <div
                key={m.user_id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '10px 14px',
                  border: '1px solid #f3f4f6',
                  borderRadius: '8px',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.875rem', fontWeight: 600, color: '#111827' }}>
                    {name}{' '}
                    {isSelf && (
                      <span style={{ fontSize: '0.72rem', fontWeight: 500, color: '#6b7280' }}>
                        ({t('companyTeam.you_badge')})
                      </span>
                    )}
                  </div>
                  {m.email && <div style={{ fontSize: '0.78rem', color: '#6b7280' }}>{m.email}</div>}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: '999px',
                      backgroundColor: m.role === 'admin' ? '#ecfdf5' : '#f3f4f6',
                      color: m.role === 'admin' ? '#047857' : '#374151',
                    }}
                  >
                    {m.role === 'admin' ? t('companyTeam.role_admin') : t('companyTeam.role_recruiter')}
                  </span>

                  {isAdmin && !isSelf && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.user_id)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#dc2626',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {t('companyTeam.remove_member')}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

const miniBtnStyle = {
  backgroundColor: '#ffffff',
  border: '1px solid #d1d5db',
  borderRadius: '6px',
  padding: '3px 8px',
  fontSize: '0.75rem',
  fontWeight: 600,
  color: '#374151',
  cursor: 'pointer',
}