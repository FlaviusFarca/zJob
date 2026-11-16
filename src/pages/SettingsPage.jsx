import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'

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

export default function SettingsPage() {
  const { user, profile, signOut, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage?.split('-')[0] || 'ro'

  const isCandidate = profile?.role === 'candidat'
  const accountEmail = user?.email || profile?.email || ''

  // Public profile visibility state
  const [isPublic, setIsPublic] = useState(profile?.is_public !== false)
  const [privacySaving, setPrivacySaving] = useState(false)
  const [privacyNotice, setPrivacyNotice] = useState(null)
  const [copiedLink, setCopiedLink] = useState(false)

  // Change password state
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [passwordMessage, setPasswordMessage] = useState(null)
  const [passwordError, setPasswordError] = useState(null)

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
      if (e.key === 'Escape' && !deleteLoading) {
        closeDeleteModal()
      }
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
          ? t('settings.public_enabled_msg', { defaultValue: 'Profilul tău public este acum vizibil.' })
          : t('settings.public_disabled_msg', { defaultValue: 'Profilul tău public a fost ascuns.' }),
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

    if (password.length < 8) {
      return setPasswordError(t('settings.password_min'))
    }
    if (password !== confirmPassword) {
      return setPasswordError(t('settings.password_mismatch'))
    }

    setPasswordLoading(true)
    const { error } = await supabase.auth.updateUser({ password })
    setPasswordLoading(false)

    if (error) {
      setPasswordError(error.message)
    } else {
      setPasswordMessage(t('settings.password_updated'))
      setPassword('')
      setConfirmPassword('')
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
      ? t('profile.role_candidate', { defaultValue: 'Candidat' })
      : profile?.role === 'angajator'
        ? t('profile.role_employer', { defaultValue: 'Angajator' })
        : profile?.role || '—'

  const memberSince = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString(lang === 'en' ? 'en-GB' : 'ro-RO', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null

  return (
    <div className="dash-layout">
      <main className="dash-main">
        <div className="settings-page">
          <header className="settings-page__header">
            <div>
              <h1 className="settings-page__title">{t('settings.title')}</h1>
              <p className="settings-page__subtitle">
                {t('settings.subtitle', {
                  defaultValue: 'Gestionează datele contului, confidențialitatea și securitatea accesului.',
                })}
              </p>
            </div>
            <Link to="/profile" className="auth-btn auth-btn--secondary settings-page__profile-link">
              {t('settings.edit_profile', { defaultValue: 'Editează profilul →' })}
            </Link>
          </header>

          {/* 1. Informații cont */}
          <section className="settings-card">
            <div className="settings-card__header">
              <h2 className="settings-card__title">
                {t('settings.account_info', { defaultValue: 'Detalii cont' })}
              </h2>
            </div>

            <div className="settings-info-grid">
              <div className="settings-info-item">
                <span className="settings-info-item__label">
                  {t('settings.email_label', { defaultValue: 'Adresă de email' })}
                </span>
                <span className="settings-info-item__value">{accountEmail || '—'}</span>
              </div>

              <div className="settings-info-item">
                <span className="settings-info-item__label">
                  {t('settings.role_label', { defaultValue: 'Tip cont' })}
                </span>
                <span className="settings-role-badge">{roleLabel}</span>
              </div>

              {memberSince && (
                <div className="settings-info-item">
                  <span className="settings-info-item__label">
                    {t('settings.member_since', { defaultValue: 'Membru din' })}
                  </span>
                  <span className="settings-info-item__value">{memberSince}</span>
                </div>
              )}
            </div>
          </section>

          {/* 2. Confidențialitate profil public (doar candidați) */}
          {isCandidate && (
            <section className="settings-card">
              <div className="settings-card__header">
                <h2 className="settings-card__title">
                  {t('settings.privacy_title', { defaultValue: 'Confidențialitate & profil public' })}
                </h2>
              </div>

              <div className="settings-privacy-row">
                <div className="settings-privacy-row__text">
                  <div className="settings-privacy-row__heading">
                    {t('settings.public_profile_toggle', { defaultValue: 'Profil public activ' })}
                  </div>
                  <p className="settings-privacy-row__desc">
                    {profile?.username
                      ? t('settings.public_profile_desc_has_username', {
                          defaultValue:
                            'Când este activ, profilul tău digital poate fi accesat prin linkul public (numărul de telefon rămâne mereu ascuns).',
                        })
                      : t('settings.public_profile_desc_no_username', {
                          defaultValue:
                            'Setează un username în pagina de profil pentru a activa linkul tău public.',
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
                <div className="settings-public-bar">
                  <code className="settings-public-bar__url">
                    {`${window.location.origin}/p/${profile.username}`}
                  </code>
                  <div className="settings-public-bar__actions">
                    <button
                      type="button"
                      className="auth-btn auth-btn--secondary"
                      style={{ width: 'auto', padding: '6px 12px', fontSize: '13px' }}
                      onClick={handleCopyPublicUrl}
                    >
                      {copiedLink
                        ? t('settings.copied', { defaultValue: 'Copiat!' })
                        : t('settings.copy_link', { defaultValue: 'Copiază link' })}
                    </button>
                    {isPublic && (
                      <Link
                        to={`/p/${profile.username}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="settings-public-bar__open"
                      >
                        {t('settings.open_public', { defaultValue: 'Deschide ↗' })}
                      </Link>
                    )}
                  </div>
                </div>
              )}

              {privacyNotice && (
                <div
                  className={`auth-alert ${privacyNotice.type === 'error' ? 'auth-alert--error' : 'auth-alert--success'}`}
                  style={{ marginTop: '14px', marginBottom: 0 }}
                >
                  {privacyNotice.text}
                </div>
              )}
            </section>
          )}

          {/* 3. Securitate (Parola) */}
          <section className="settings-card">
            <div className="settings-card__header">
              <h2 className="settings-card__title">{t('settings.security')}</h2>
            </div>

            <form onSubmit={handleUpdatePassword} className="settings-form">
              <div className="settings-form__grid">
                <div>
                  <label className="profile-label" htmlFor="settings-new-password">
                    {t('settings.new_password')}
                  </label>
                  <div className="settings-password-field">
                    <input
                      id="settings-new-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      className="profile-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                    />
                    <button
                      type="button"
                      className="settings-password-field__toggle"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? t('settings.hide_password', { defaultValue: 'Ascunde parola' })
                          : t('settings.show_password', { defaultValue: 'Arată parola' })
                      }
                    >
                      {showPassword ? '🙈' : '👁️'}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="profile-label" htmlFor="settings-confirm-password">
                    {t('settings.confirm_password')}
                  </label>
                  <input
                    id="settings-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    className="profile-input"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                  />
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
                    {strength.key === 'weak' && t('settings.pwd_weak', { defaultValue: 'Parolă slabă (minim 8 caractere)' })}
                    {strength.key === 'medium' && t('settings.pwd_medium', { defaultValue: 'Parolă medie' })}
                    {strength.key === 'strong' && t('settings.pwd_strong', { defaultValue: 'Parolă puternică' })}
                  </span>
                </div>
              )}

              {passwordError && (
                <div className="auth-alert auth-alert--error" style={{ margin: 0 }}>
                  {passwordError}
                </div>
              )}
              {passwordMessage && (
                <div className="auth-alert auth-alert--success" style={{ margin: 0 }}>
                  {passwordMessage}
                </div>
              )}

              <div>
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="auth-btn auth-btn--primary"
                  style={{ width: 'auto', padding: '10px 22px' }}
                >
                  {passwordLoading ? t('settings.updating') : t('settings.update_password')}
                </button>
              </div>
            </form>
          </section>

          {/* 4. Danger Zone */}
          <section className="settings-card settings-card--danger">
            <div className="settings-card__header">
              <h2 className="settings-card__title settings-card__title--danger">
                {t('settings.danger_zone')}
              </h2>
            </div>

            <div className="settings-danger-row">
              <p className="settings-danger-row__text">
                {t('settings.delete_warning', {
                  data: isCandidate ? t('settings.candidate_data') : t('settings.employer_data'),
                })}
              </p>
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                className="settings-danger-btn"
              >
                {t('settings.delete_account')}
              </button>
            </div>
          </section>
        </div>

        {/* Modal de confirmare ștergere */}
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
                <div className="auth-alert auth-alert--error" style={{ marginBottom: '16px' }}>
                  {deleteError}
                </div>
              )}

              <div className="settings-modal__actions">
                <button
                  type="button"
                  onClick={closeDeleteModal}
                  disabled={deleteLoading}
                  className="auth-btn auth-btn--secondary"
                  style={{ width: 'auto', padding: '10px 18px' }}
                >
                  {t('settings.cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  disabled={deleteLoading || !isDeleteReady}
                  className="settings-danger-btn settings-danger-btn--solid"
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
