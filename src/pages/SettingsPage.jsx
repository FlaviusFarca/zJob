import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import EmailNotificationSettings from '../components/EmailNotificationSettings'

function getPasswordStrength(pwd) {
  if (!pwd) return { score: 0, key: '' }
  let score = 0
  if (pwd.length >= 8) score += 1
  if (pwd.length >= 12) score += 1
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1
  if (/\d/.test(pwd) || /[^A-Za-z0-9]/.test(pwd)) score += 1

  if (score <= 1) return { score: 1, key: 'weak' }
  if (score <= 3) return { score: 2, key: 'medium' }
  return { score: 3, key: 'strong' }
}

function EyeIcon({ open }) {
  if (open) {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
        <path d="m1 1 22 22" />
      </svg>
    )
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  )
}

export default function SettingsPage() {
  const { user, profile, signOut, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage?.split('-')[0] || 'ro'

  const isCandidate = profile?.role === 'candidat'
  const accountEmail = user?.email || profile?.email || ''

  // Privacy state
  const [isPublic, setIsPublic] = useState(profile?.is_public !== false)
  const [privacySaving, setPrivacySaving] = useState(false)
  const [privacyNotice, setPrivacyNotice] = useState(null)
  const [copiedLink, setCopiedLink] = useState(false)

  // Security & Password state
  const [currentPassword, setCurrentPassword] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrentPwd, setShowCurrentPwd] = useState(false)
  const [showNewPwd, setShowNewPwd] = useState(false)
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [passwordMessage, setPasswordMessage] = useState(null)
  const [passwordError, setPasswordError] = useState(null)
  const [revokingSessions, setRevokingSessions] = useState(false)
  const [sessionNotice, setSessionNotice] = useState(null)

  // Delete account state
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleteConfirmation, setDeleteConfirmation] = useState('')
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteError, setDeleteError] = useState(null)

  useEffect(() => {
    if (profile) {
      setIsPublic(profile.is_public !== false)
    }
  }, [profile])

  useEffect(() => {
    if (!showDeleteModal) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !deleteLoading) closeDeleteModal()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [showDeleteModal, deleteLoading])

  const closeDeleteModal = () => {
    setShowDeleteModal(false)
    setDeleteConfirmation('')
    setDeleteError(null)
  }

  const handleTogglePublicProfile = async () => {
    if (!profile?.id || privacySaving) return
    const nextValue = !isPublic
    setIsPublic(nextValue)
    setPrivacySaving(true)
    setPrivacyNotice(null)

    const { error } = await supabase
      .from('profiles')
      .update({ is_public: nextValue })
      .eq('id', profile.id)

    setPrivacySaving(false)

    if (error) {
      setIsPublic(!nextValue)
      setPrivacyNotice({ type: 'error', text: error.message })
    } else {
      await refreshProfile?.()
      setPrivacyNotice({
        type: 'success',
        text: nextValue
          ? t('settings.public_enabled_msg', { defaultValue: 'Public profile is now visible.' })
          : t('settings.public_disabled_msg', { defaultValue: 'Public profile is now hidden.' }),
      })
    }
  }

  const handleCopyPublicUrl = async () => {
    if (!profile?.username) return
    const url = `${window.location.origin}/p/${profile.username}`
    try {
      await navigator.clipboard.writeText(url)
      setCopiedLink(true)
      window.setTimeout(() => setCopiedLink(false), 2500)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleUpdatePassword = async (e) => {
    e.preventDefault()
    setPasswordError(null)
    setPasswordMessage(null)

    if (!currentPassword) {
      return setPasswordError(
        t('settings.current_password_required', { defaultValue: 'Enter your current password to confirm.' })
      )
    }
    if (password.length < 8) {
      return setPasswordError(t('settings.password_min'))
    }
    if (password === currentPassword) {
      return setPasswordError(
        t('settings.password_same_as_old', { defaultValue: 'New password must be different from your current password.' })
      )
    }
    if (password !== confirmPassword) {
      return setPasswordError(t('settings.password_mismatch'))
    }

    setPasswordLoading(true)

    // 1. Re-autentificare obligatorie cu parola curentă
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: accountEmail,
      password: currentPassword,
    })

    if (verifyError) {
      setPasswordLoading(false)
      return setPasswordError(
        t('settings.current_password_invalid', { defaultValue: 'Current password is incorrect.' })
      )
    }

    // 2. Actualizare parolă
    const { error: updateError } = await supabase.auth.updateUser({ password })

    if (updateError) {
      setPasswordLoading(false)
      return setPasswordError(updateError.message)
    }

    // 3. Revocă sesiunile de pe alte dispozitive
    await supabase.auth.signOut({ scope: 'others' })

    setPasswordLoading(false)
    setPasswordMessage(
      t('settings.password_updated_sessions', {
        defaultValue: 'Password updated and other active sessions were signed out.',
      })
    )
    setCurrentPassword('')
    setPassword('')
    setConfirmPassword('')
  }

  const handleSignOutOtherDevices = async () => {
    setRevokingSessions(true)
    setSessionNotice(null)
    const { error } = await supabase.auth.signOut({ scope: 'others' })
    setRevokingSessions(false)

    if (error) {
      setSessionNotice({ type: 'error', text: error.message })
    } else {
      setSessionNotice({
        type: 'success',
        text: t('settings.other_sessions_revoked', { defaultValue: 'Signed out from all other devices.' }),
      })
    }
  }

  const deleteKeyword = t('settings.delete_keyword')
  const isDeleteReady = deleteConfirmation.trim() === deleteKeyword

  const handleDeleteAccount = async () => {
    if (!isDeleteReady) {
      return setDeleteError(t('settings.delete_keyword_error', { keyword: deleteKeyword }))
    }

    setDeleteLoading(true)
    setDeleteError(null)

    const { error } = await supabase.rpc('delete_user_account')
    setDeleteLoading(false)

    if (error) {
      setDeleteError(error.message)
    } else {
      await signOut()
      navigate('/')
    }
  }

  const strength = getPasswordStrength(password)
  const roleLabel =
    profile?.role === 'candidat'
      ? t('profile.role_candidate', { defaultValue: 'Candidate' })
      : profile?.role === 'angajator'
        ? t('profile.role_employer', { defaultValue: 'Employer' })
        : profile?.role || '—'

  const memberSince = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString(lang === 'en' ? 'en-GB' : 'ro-RO', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null

  return (
    <div className="dash-layout">
      <main className="dash-main">
        <div className="settings-shell">
          <header className="settings-header">
            <div>
              <h1 className="settings-header__title">{t('settings.title')}</h1>
              <p className="settings-header__subtitle">
                {t('settings.subtitle_clean', {
                  defaultValue: 'Manage your account details, security, and email preferences.',
                })}
              </p>
            </div>
            <Link to="/profile" className="auth-btn auth-btn--secondary settings-header__btn">
              {t('settings.edit_profile', { defaultValue: 'Edit profile' })}
            </Link>
          </header>

          <div className="settings-surface">
            {/* 1. Account details */}
            <section className="settings-row">
              <div className="settings-row__meta">
                <h2 className="settings-row__title">
                  {t('settings.account_info', { defaultValue: 'Account details' })}
                </h2>
                <p className="settings-row__desc">
                  {t('settings.account_info_desc', {
                    defaultValue: 'Identification details associated with your zJob account.',
                  })}
                </p>
              </div>

              <div className="settings-row__body">
                <dl className="settings-kv-list">
                  <div className="settings-kv-item">
                    <dt>{t('settings.email_label', { defaultValue: 'Email' })}</dt>
                    <dd>{accountEmail || '—'}</dd>
                  </div>
                  <div className="settings-kv-item">
                    <dt>{t('settings.role_label', { defaultValue: 'Role' })}</dt>
                    <dd>
                      <span className="settings-pill">{roleLabel}</span>
                    </dd>
                  </div>
                  {memberSince && (
                    <div className="settings-kv-item">
                      <dt>{t('settings.member_since', { defaultValue: 'Member since' })}</dt>
                      <dd>{memberSince}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </section>

            {/* 2. Public profile (candidates) */}
            {isCandidate && (
              <section className="settings-row">
                <div className="settings-row__meta">
                  <h2 className="settings-row__title">
                    {t('settings.privacy_title', { defaultValue: 'Public profile' })}
                  </h2>
                  <p className="settings-row__desc">
                    {t('settings.privacy_desc', {
                      defaultValue: 'Control who can access your digital CV via a direct link.',
                    })}
                  </p>
                </div>

                <div className="settings-row__body">
                  <div className="settings-toggle-box">
                    <div>
                      <div className="settings-toggle-box__title">
                        {t('settings.public_profile_toggle', { defaultValue: 'Visible via public link' })}
                      </div>
                      <p className="settings-toggle-box__desc">
                        {profile?.username
                          ? t('settings.public_profile_desc_has_username', {
                              defaultValue: 'Your phone number always stays hidden in the public version.',
                            })
                          : t('settings.public_profile_desc_no_username', {
                              defaultValue: 'Set a username in your profile to activate your public link.',
                            })}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={isPublic}
                      disabled={!profile?.username || privacySaving}
                      onClick={handleTogglePublicProfile}
                      className={`settings-switch ${isPublic && profile?.username ? 'settings-switch--on' : ''}`}
                    >
                      <span className="settings-switch__thumb" />
                    </button>
                  </div>

                  {profile?.username && (
                    <div className="settings-link-bar">
                      <span className="settings-link-bar__text">
                        {`${window.location.host}/p/${profile.username}`}
                      </span>
                      <div className="settings-link-bar__actions">
                        <button
                          type="button"
                          className="settings-ghost-btn"
                          onClick={handleCopyPublicUrl}
                        >
                          {copiedLink
                            ? t('settings.copied', { defaultValue: 'Copied' })
                            : t('settings.copy_link', { defaultValue: 'Copy' })}
                        </button>
                        {isPublic && (
                          <Link
                            to={`/p/${profile.username}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="settings-ghost-btn settings-ghost-btn--accent"
                          >
                            {t('settings.open_public', { defaultValue: 'Open ↗' })}
                          </Link>
                        )}
                      </div>
                    </div>
                  )}

                  {privacyNotice && (
                    <p
                      className={`settings-inline-msg ${
                        privacyNotice.type === 'error'
                          ? 'settings-inline-msg--error'
                          : 'settings-inline-msg--success'
                      }`}
                    >
                      {privacyNotice.text}
                    </p>
                  )}
                </div>
              </section>
            )}

            {/* 3. Security */}
            <section className="settings-row">
              <div className="settings-row__meta">
                <h2 className="settings-row__title">{t('settings.security')}</h2>
                <p className="settings-row__desc">
                  {t('settings.security_desc', {
                    defaultValue: 'Verify your current password before setting a new one of at least 8 characters.',
                  })}
                </p>
              </div>

              <div className="settings-row__body">
                <form onSubmit={handleUpdatePassword} className="settings-form" autoComplete="off">
                  <div className="settings-form__grid">
                    <div>
                      <label className="profile-label" htmlFor="settings-current-password">
                        {t('settings.current_password', { defaultValue: 'Current password' })}
                      </label>
                      <div className="settings-pwd-wrap">
                        <input
                          id="settings-current-password"
                          name="current_password"
                          type={showCurrentPwd ? 'text' : 'password'}
                          autoComplete="current-password"
                          className="profile-input"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="••••••••"
                          required
                        />
                        <button
                          type="button"
                          className="settings-pwd-wrap__btn"
                          onClick={() => setShowCurrentPwd((prev) => !prev)}
                          aria-label={showCurrentPwd ? 'Hide password' : 'Show password'}
                        >
                          <EyeIcon open={showCurrentPwd} />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="settings-form__grid">
                    <div>
                      <label className="profile-label" htmlFor="settings-new-password">
                        {t('settings.new_password')}
                      </label>
                      <div className="settings-pwd-wrap">
                        <input
                          id="settings-new-password"
                          name="new_password_entry"
                          type={showNewPwd ? 'text' : 'password'}
                          autoComplete="new-password"
                          data-lpignore="true"
                          className="profile-input"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          required
                        />
                        <button
                          type="button"
                          className="settings-pwd-wrap__btn"
                          onClick={() => setShowNewPwd((prev) => !prev)}
                          aria-label={showNewPwd ? 'Hide password' : 'Show password'}
                        >
                          <EyeIcon open={showNewPwd} />
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="profile-label" htmlFor="settings-confirm-password">
                        {t('settings.confirm_password')}
                      </label>
                      <div className="settings-pwd-wrap">
                        <input
                          id="settings-confirm-password"
                          name="confirm_password_entry"
                          type={showNewPwd ? 'text' : 'password'}
                          autoComplete="new-password"
                          data-lpignore="true"
                          className="profile-input"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••"
                          required
                        />
                        <button
                          type="button"
                          className="settings-pwd-wrap__btn"
                          onClick={() => setShowNewPwd((prev) => !prev)}
                          aria-label={showNewPwd ? 'Hide password' : 'Show password'}
                        >
                          <EyeIcon open={showNewPwd} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {password && (
                    <div className="settings-strength">
                      <div className="settings-strength__bars">
                        <span className={`settings-strength__bar ${strength.score >= 1 ? `settings-strength__bar--${strength.key}` : ''}`} />
                        <span className={`settings-strength__bar ${strength.score >= 2 ? `settings-strength__bar--${strength.key}` : ''}`} />
                        <span className={`settings-strength__bar ${strength.score >= 3 ? `settings-strength__bar--${strength.key}` : ''}`} />
                      </div>
                      <span className="settings-strength__label">
                        {strength.key === 'weak' && t('settings.pwd_weak', { defaultValue: 'Weak password' })}
                        {strength.key === 'medium' && t('settings.pwd_medium', { defaultValue: 'Medium password' })}
                        {strength.key === 'strong' && t('settings.pwd_strong', { defaultValue: 'Strong password' })}
                      </span>
                    </div>
                  )}

                  {passwordError && (
                    <p className="settings-inline-msg settings-inline-msg--error">{passwordError}</p>
                  )}
                  {passwordMessage && (
                    <p className="settings-inline-msg settings-inline-msg--success">{passwordMessage}</p>
                  )}

                  <div className="settings-form__actions" style={{ gap: '10px', flexWrap: 'wrap' }}>
                    <button
                      type="submit"
                      disabled={passwordLoading}
                      className="auth-btn auth-btn--primary"
                      style={{ width: 'auto', padding: '9px 18px', fontSize: '14px' }}
                    >
                      {passwordLoading ? t('settings.updating') : t('settings.update_password')}
                    </button>

                    <button
                      type="button"
                      disabled={revokingSessions}
                      onClick={handleSignOutOtherDevices}
                      className="auth-btn auth-btn--secondary"
                      style={{ width: 'auto', padding: '9px 16px', fontSize: '13.5px' }}
                    >
                      {revokingSessions
                        ? t('settings.revoking_sessions', { defaultValue: 'Signing out...' })
                        : t('settings.sign_out_others', { defaultValue: 'Sign out other devices' })}
                    </button>
                  </div>

                  {sessionNotice && (
                    <p
                      className={`settings-inline-msg ${
                        sessionNotice.type === 'error'
                          ? 'settings-inline-msg--error'
                          : 'settings-inline-msg--success'
                      }`}
                    >
                      {sessionNotice.text}
                    </p>
                  )}
                </form>
              </div>
            </section>

            <section className="settings-row">
              <div className="settings-row__meta">
                <h2 className="settings-row__title">
                  {t('settings.email_notifications', { defaultValue: 'Email notifications' })}
                </h2>
                <p className="settings-row__desc">
                  {t('settings.email_notifications_desc', { defaultValue: 'Control which zJob email notifications you receive.' })}
                </p>
              </div>
              <div className="settings-row__body">
                <EmailNotificationSettings />
              </div>
            </section>

            {/* 4. Danger zone */}
            <section className="settings-row settings-row--last">
              <div className="settings-row__meta">
                <h2 className="settings-row__title">{t('settings.danger_zone')}</h2>
                <p className="settings-row__desc">
                  {t('settings.danger_desc', {
                    defaultValue: 'Irreversible action on your account and associated data.',
                  })}
                </p>
              </div>

              <div className="settings-row__body">
                <p className="settings-danger-copy">
                  {isCandidate
                    ? t('settings.delete_candidate_clean', {
                        defaultValue:
                          'Deleting your account permanently removes your profile, submitted applications, saved jobs, and active alerts.',
                      })
                    : t('settings.delete_employer_clean', {
                        defaultValue:
                          'Deleting your account permanently removes your profile, company, job listings, and received applications.',
                      })}
                </p>
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(true)}
                  className="settings-delete-trigger"
                >
                  {t('settings.delete_account')}
                </button>
              </div>
            </section>
          </div>
        </div>

        {/* Delete confirmation modal */}
        {showDeleteModal && (
          <div
            className="settings-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget && !deleteLoading) closeDeleteModal()
            }}
          >
            <div className="settings-modal">
              <h3 id="delete-account-modal-title" className="settings-modal__title">
                {t('settings.are_you_sure')}
              </h3>
              <p className="settings-modal__desc">
                {t('settings.type_keyword')} <strong>{deleteKeyword}</strong> {t('settings.to_confirm')}
              </p>

              <input
                type="text"
                className="profile-input settings-modal__input"
                value={deleteConfirmation}
                onChange={(e) => setDeleteConfirmation(e.target.value)}
                placeholder={deleteKeyword}
                autoFocus
              />

              {deleteError && (
                <p className="settings-inline-msg settings-inline-msg--error" style={{ marginBottom: '14px' }}>
                  {deleteError}
                </p>
              )}

              <div className="settings-modal__actions">
                <button
                  type="button"
                  onClick={closeDeleteModal}
                  disabled={deleteLoading}
                  className="auth-btn auth-btn--secondary"
                  style={{ width: 'auto', padding: '9px 16px' }}
                >
                  {t('settings.cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  disabled={deleteLoading || !isDeleteReady}
                  className="settings-delete-confirm"
                >
                  {deleteLoading ? t('settings.deleting') : t('settings.confirm_delete')}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
