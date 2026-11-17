// src/components/profile/EmployerProfileView.jsx
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../lib/AuthProvider'
import { supabase } from '../../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import { capitalizeName, isValidOptionalUrl, normalizeUrl } from '../../lib/profileHelpers'

export default function EmployerProfileView() {
  const { user, profile, signOut, refreshProfile } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [activeTab, setActiveTab] = useState('personal')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [country, setCountry] = useState('România')
  const [linkedinUrl, setLinkedinUrl] = useState('')

  const [companies, setCompanies] = useState([])
  const [loadingCompanies, setLoadingCompanies] = useState(true)

  const [inviteInput, setInviteInput] = useState('')
  const [joiningCode, setJoiningCode] = useState(false)

  useEffect(() => {
    if (!profile) return
    setFirstName(profile.first_name || '')
    setLastName(profile.last_name || '')
    setPhone(profile.phone || '')
    setCity(profile.city || '')
    setCountry(profile.country || 'România')
    setLinkedinUrl(profile.linkedin_url || '')
  }, [profile])

  useEffect(() => {
    if (!profile?.id) return
    let isMounted = true

    async function fetchCompanies() {
      const { data } = await supabase
        .from('company_members')
        .select('role, companies ( id, name, cui, address, status, invite_code, is_domain_verified )')
        .eq('user_id', profile.id)

      if (isMounted) {
        const mapped = (data || [])
          .filter((row) => row.companies)
          .map((row) => ({ ...row.companies, memberRole: row.role }))
        setCompanies(mapped)
        setLoadingCompanies(false)
      }
    }

    fetchCompanies()
    return () => { isMounted = false }
  }, [profile?.id])

  if (!profile) return null

  const getInitials = () => {
    const f = firstName.trim()[0] || profile.first_name?.[0] || ''
    const l = lastName.trim()[0] || profile.last_name?.[0] || ''
    if (f || l) return `${f}${l}`.toUpperCase()
    return (user?.email?.[0] || 'E').toUpperCase()
  }

  const displayName = [firstName.trim(), lastName.trim()].filter(Boolean).join(' ') || user?.email || ''

  const handleSave = async (e) => {
    e.preventDefault()
    setMessage('')
    setError('')

    const cleanFirst = capitalizeName(firstName)
    const cleanLast = capitalizeName(lastName)

    if (!cleanFirst || !cleanLast) {
      setError(t('employerProfile.err_name_required'))
      return
    }

    if (!isValidOptionalUrl(linkedinUrl)) {
      setError(t('employerProfile.err_invalid_linkedin'))
      return
    }

    const cleanLinkedin = normalizeUrl(linkedinUrl)
    setFirstName(cleanFirst)
    setLastName(cleanLast)
    setLinkedinUrl(cleanLinkedin)

    setSaving(true)
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        first_name: cleanFirst,
        last_name: cleanLast,
        phone: phone.trim() || null,
        city: city.trim() || null,
        country: country.trim() || null,
        linkedin_url: cleanLinkedin || null,
      })
      .eq('id', profile.id)

    if (updateError) {
      setError(updateError.message)
    } else {
      await refreshProfile?.()
      setMessage(t('employerProfile.saved_success'))
    }
    setSaving(false)
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/')
  }

  const handleJoinByCode = async (e) => {
    e.preventDefault()
    if (!inviteInput.trim()) return
    setJoiningCode(true)
    setError('')
    setMessage('')
    try {
      const { data, error: rpcErr } = await supabase.rpc('join_company_by_invite', {
        p_invite_code: inviteInput.trim(),
      })
      if (rpcErr) throw rpcErr
      if (!data?.ok) {
        setError(t('employerProfile.err_invalid_invite_code'))
      } else {
        setMessage(t('employerProfile.joined_company_success', { company: data.company_name }))
        setInviteInput('')
        const { data: refreshed } = await supabase
          .from('company_members')
          .select('role, companies ( id, name, cui, address, status, invite_code, is_domain_verified )')
          .eq('user_id', profile.id)
        setCompanies((refreshed || []).filter((r) => r.companies).map((r) => ({ ...r.companies, memberRole: r.role })))
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setJoiningCode(false)
    }
  }

  const navItems = [
    { id: 'personal', label: t('employerProfile.nav_personal'), count: null },
    { id: 'companies', label: t('employerProfile.nav_companies'), count: companies.length || null },
    { id: 'security', label: t('employerProfile.nav_security'), count: null },
  ]

  const statusBadge = (status) => {
    if (status === 'verified' || status === 'approved') {
      return { label: t('employerProfile.status_verified'), bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' }
    }
    if (status === 'rejected') {
      return { label: t('employerProfile.status_rejected'), bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' }
    }
    return { label: t('employerProfile.status_pending'), bg: '#fffbeb', color: '#b45309', border: '#fde68a' }
  }

  return (
    <div className="profile-page-layout">
      <aside className="profile-sidebar">
        <div className="profile-sidebar__identity">
          <div className="profile-sidebar__avatar">{getInitials()}</div>
          <h2 className="profile-sidebar__name">{displayName}</h2>
          <div className="profile-sidebar__role">
            {t('profile.role_employer', { defaultValue: 'Employer' })}
          </div>
        </div>

        <nav className="profile-nav" aria-label={t('profile.nav_label')}>
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id)
                setMessage('')
                setError('')
              }}
              className={`profile-nav__item ${activeTab === item.id ? 'profile-nav__item--active' : ''}`}
              aria-current={activeTab === item.id ? 'page' : undefined}
            >
              <span>{item.label}</span>
              {item.count !== null && <span className="profile-nav__badge">{item.count}</span>}
            </button>
          ))}
        </nav>

        <div className="profile-sidebar__footer">
          <button type="button" onClick={handleSignOut} className="profile-signout">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 17l5-5-5-5M15 12H3" />
              <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
            </svg>
            {t('profile.sign_out')}
          </button>
        </div>
      </aside>

      <main className="profile-content">
        {message && (
          <div className="auth-alert auth-alert--success" style={{ marginBottom: '20px' }}>
            {message}
          </div>
        )}
        {error && (
          <div className="auth-alert auth-alert--error" style={{ marginBottom: '20px' }}>
            {error}
          </div>
        )}

        {activeTab === 'personal' && (
          <form onSubmit={handleSave}>
            <div className="profile-content__header" style={{ marginBottom: '20px' }}>
              <div>
                <h1 className="profile-content__title">{t('employerProfile.nav_personal')}</h1>
                <p style={{ fontSize: '0.875rem', color: '#6b7280', margin: '4px 0 0' }}>
                  {t('employerProfile.personal_subtitle')}
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div>
                <label style={labelStyle}>{t('employerProfile.email_label')}</label>
                <input
                  type="email"
                  value={user?.email || ''}
                  disabled
                  style={{ ...inputStyle, backgroundColor: '#f9fafb', color: '#6b7280', cursor: 'not-allowed' }}
                />
                <p style={{ fontSize: '0.78rem', color: '#6b7280', margin: '5px 0 0' }}>
                  {t('employerProfile.email_hint')}
                </p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div>
                  <label style={labelStyle} htmlFor="emp-first-name">
                    {t('employerProfile.first_name')}
                  </label>
                  <input
                    id="emp-first-name"
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder={t('employerProfile.first_name_placeholder')}
                    required
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label style={labelStyle} htmlFor="emp-last-name">
                    {t('employerProfile.last_name')}
                  </label>
                  <input
                    id="emp-last-name"
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder={t('employerProfile.last_name_placeholder')}
                    required
                    style={inputStyle}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div>
                  <label style={labelStyle} htmlFor="emp-phone">
                    {t('employerProfile.phone')}
                  </label>
                  <input
                    id="emp-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t('employerProfile.phone_placeholder')}
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label style={labelStyle} htmlFor="emp-city">
                    {t('employerProfile.city')}
                  </label>
                  <input
                    id="emp-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder={t('employerProfile.city_placeholder')}
                    style={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label style={labelStyle} htmlFor="emp-linkedin">
                  {t('employerProfile.linkedin')}{' '}
                  <span style={{ fontWeight: 400, color: '#9ca3af' }}>({t('createJob.optional')})</span>
                </label>
                <input
                  id="emp-linkedin"
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder={t('employerProfile.linkedin_placeholder')}
                  style={inputStyle}
                />
              </div>

              <div style={{ paddingTop: '8px' }}>
                <button
                  type="submit"
                  className="auth-btn auth-btn--primary"
                  style={{ width: 'auto', padding: '10px 24px' }}
                  disabled={saving}
                >
                  {saving ? t('employerProfile.saving') : t('employerProfile.save_changes')}
                </button>
              </div>
            </div>
          </form>
        )}

        {activeTab === 'companies' && (
          <div>
            <div className="profile-content__header" style={{ marginBottom: '20px' }}>
              <div>
                <h1 className="profile-content__title">{t('employerProfile.companies_title')}</h1>
                <p style={{ fontSize: '0.875rem', color: '#6b7280', margin: '4px 0 0' }}>
                  {t('employerProfile.companies_subtitle')}
                </p>
              </div>
              <Link
                to="/dashboard/company/new"
                className="auth-btn auth-btn--primary"
                style={{ width: 'auto', padding: '9px 18px', textDecoration: 'none' }}
              >
                + {t('employerProfile.add_company')}
              </Link>
            </div>

            {loadingCompanies ? (
              <p style={{ fontSize: '0.9rem', color: '#6b7280' }}>{t('profile.loading')}</p>
            ) : companies.length === 0 ? (
              <div style={{ border: '1px solid #e5e7eb', borderRadius: '10px', padding: '28px', textAlign: 'center' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#111827', margin: '0 0 6px' }}>
                  {t('employerProfile.no_companies_title')}
                </h3>
                <p style={{ fontSize: '0.875rem', color: '#6b7280', margin: '0 0 18px' }}>
                  {t('employerProfile.no_companies_desc')}
                </p>
                <Link
                  to="/dashboard/company/new"
                  className="auth-btn auth-btn--primary"
                  style={{ width: 'auto', padding: '9px 18px', textDecoration: 'none', display: 'inline-block' }}
                >
                  + {t('employerProfile.add_company')}
                </Link>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {companies.map((c) => {
                  const badge = statusBadge(c.status)
                  return (
                    <div
                      key={c.id}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                        padding: '16px 18px',
                        border: '1px solid #e5e7eb',
                        borderRadius: '10px',
                        backgroundColor: '#ffffff',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.95rem', color: '#111827' }}>{c.name}</div>
                          <div style={{ fontSize: '0.8125rem', color: '#6b7280', marginTop: '2px' }}>
                            CUI: {c.cui}{c.address ? ` · ${c.address}` : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <span
                            style={{
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              padding: '3px 10px',
                              borderRadius: '999px',
                              backgroundColor: badge.bg,
                              color: badge.color,
                              border: `1px solid ${badge.border}`,
                            }}
                          >
                            {badge.label}
                          </span>
                          {c.memberRole === 'admin' && c.invite_code && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: '#4b5563' }}>
                              <span style={{ fontWeight: 600, color: '#111827' }}>{t('employerProfile.invite_code_label')}:</span>
                              <code style={{ backgroundColor: '#f3f4f6', padding: '2px 6px', borderRadius: '4px', fontSize: '0.8rem' }}>
                                {c.invite_code}
                              </code>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}

                <div style={{ marginTop: '8px', paddingTop: '16px', borderTop: '1px solid #e5e7eb' }}>
                  <h3 style={{ fontSize: '0.875rem', fontWeight: 600, color: '#374151', margin: '0 0 10px' }}>
                    {t('employerProfile.join_with_code_title')}
                  </h3>
                  <form onSubmit={handleJoinByCode} style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                    <input
                      type="text"
                      value={inviteInput}
                      onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
                      placeholder={t('employerProfile.join_with_code_placeholder')}
                      style={{ ...inputStyle, width: 'auto', minWidth: '160px', textTransform: 'uppercase' }}
                      disabled={joiningCode}
                    />
                    <button
                      type="submit"
                      disabled={joiningCode || !inviteInput.trim()}
                      style={{ ...primaryBtnStyle, border: 'none', cursor: 'pointer', padding: '9px 16px' }}
                    >
                      {joiningCode ? t('createJob.joining') : t('employerProfile.join_with_code_btn')}
                    </button>
                  </form>
                </div>

                <div style={{ marginTop: '8px' }}>
                  <Link
                    to="/dashboard/companies"
                    style={{ fontSize: '0.875rem', fontWeight: 600, color: '#059669', textDecoration: 'none' }}
                  >
                    {t('employerProfile.manage_companies')} →
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'security' && (
          <div>
            <div className="profile-content__header" style={{ marginBottom: '20px' }}>
              <div>
                <h1 className="profile-content__title">{t('employerProfile.security_title')}</h1>
                <p style={{ fontSize: '0.875rem', color: '#6b7280', margin: '4px 0 0' }}>
                  {t('employerProfile.security_subtitle')}
                </p>
              </div>
            </div>

            <Link
              to="/dashboard/settings"
              className="auth-btn auth-btn--primary"
              style={{ width: 'auto', padding: '10px 20px', textDecoration: 'none', display: 'inline-block' }}
            >
              {t('employerProfile.open_settings')} →
            </Link>
          </div>
        )}
      </main>
    </div>
  )
}

const labelStyle = {
  display: 'block',
  fontSize: '0.8125rem',
  fontWeight: 600,
  color: '#374151',
  marginBottom: '6px',
}

const inputStyle = {
  width: '100%',
  padding: '9px 12px',
  fontSize: '0.875rem',
  color: '#111827',
  backgroundColor: '#ffffff',
  border: '1px solid #d1d5db',
  borderRadius: '8px',
  outline: 'none',
  boxSizing: 'border-box',
}

const primaryBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: '#059669',
  color: '#ffffff',
  fontWeight: 600,
  fontSize: '0.875rem',
  padding: '10px 18px',
  borderRadius: '8px',
  textDecoration: 'none',
}