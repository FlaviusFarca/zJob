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

  const [isPublic, setIsPublic] = useState(profile?.is_public !== false)
  const [privacySaving, setPrivacySaving] = useState(false)
  const [privacyNotice, setPrivacyNotice] = useState(null)
  const [copiedLink, setCopiedLink] = useState(false)

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [passwordMessage, setPasswordMessage] = useState(null)
  const [passwordError, setPasswordError] = useState(null)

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
                {t('settings.subtitle', {
                  defaultValue: 'Gestionează datele contului, vizibilitatea profilului și parola.',
                })}
              </p>
            </div>
            <Link to="/profile" className="auth-btn auth-btn--secondary settings-header__btn">
              {t('settings.edit_profile', { defaultValue: 'Editează profilul' })}
            </Link>
          </header>

          <div className="settings-surface">
            {/* Secțiunea 1: Detalii cont */}
            <section className="settings-row">
              <div className="settings-row__meta">
                <h2 className="settings-row__title">
                  {t('settings.account_info', { defaultValue: 'Detalii cont' })}
                </h2>
                <p className="settings-row__desc">
                  {t('settings.account_info_desc', {
                    defaultValue: 'Informațiile de identificare asociate contului tău zJob.',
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
                    <dt>{t('settings.role_label', { defaultValue: 'Rol' })}</dt>
                    <dd>
                      <span className="settings-pill">{roleLabel}</span>
                    </dd>
                  </div>
                  {memberSince && (
                    <div className="settings-kv-item">
                      <dt>{t('settings.member_since', { defaultValue: 'Membru din' })}</dt>
                      <dd>{memberSince}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </section>

            {/* Secțiunea 2: Profil public (doar candidați) */}
            {isCandidate && (
              <section className="settings-row">
                <div className="settings-row__meta">
                  <h2 className="settings-row__title">
                    {t('settings.privacy_title', { defaultValue: 'Profil public' })}
                  </h2>
                  <p className="settings-row__desc">
                    {t('settings.privacy_desc', {
                      defaultValue: 'Controlează cine îți poate accesa CV-ul digital prin link direct.',
                    })}
                  </p>
                </div>

                <div className="settings-row__body">
                  <div className="settings-toggle-box">
                    <div>
                      <div className="settings-toggle-box__title">
                        {t('settings.public_profile_toggle', { defaultValue: 'Vizibil prin link public' })}
                      </div>
                      <p className="settings-toggle-box__desc">
                        {profile?.username
                          ? t('settings.public_profile_desc_has_username', {
                              defaultValue: 'Numărul de telefon rămâne ascuns în versiunea publică.',
                            })
                          : t('settings.public_profile_desc_no_username', {
                              defaultValue: 'Configurează un username în profil pentru a activa linkul public.',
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
                            ? t('settings.copied', { defaultValue: 'Copiat' })
                            : t('settings.copy_link', { defaultValue: 'Copiază' })}
                        </button>
                        {isPublic && (
                          <Link
                            to={`/p/${profile.username}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="settings-ghost-btn settings-ghost-btn--accent"
                          >
                            {t('settings.open_public', { defaultValue: 'Deschide ↗' })}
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

            {/* Secțiunea 3: Parolă */}
            <section className="settings-row">
              <div className="settings-row__meta">
                <h2 className="settings-row__title">{t('settings.security')}</h2>
                <p className="settings-row__desc">
                  {t('settings.security_desc', {
                    defaultValue: 'Folosește o parolă de cel puțin 8 caractere pe care nu o utilizezi în altă parte.',
                  })}
                </p>
              </div>

              <div className="settings-row__body">
                <form onSubmit={handleUpdatePassword} className="settings-form">
                  <div className="settings-form__grid">
                    <div>
                      <label className="profile-label" htmlFor="settings-new-password">
                        {t('settings.new_password')}
                      </label>
                      <div className="settings-pwd-wrap">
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
                          className="settings-pwd-wrap__btn"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword
                              ? t('settings.hide_password', { defaultValue: 'Ascunde parola' })
                              : t('settings.show_password', { defaultValue: 'Arată parola' })
                          }
                        >
                          <EyeIcon open={showPassword} />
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
                        {strength.key === 'weak' && t('settings.pwd_weak', { defaultValue: 'Parolă slabă' })}
                        {strength.key === 'medium' && t('settings.pwd_medium', { defaultValue: 'Parolă medie' })}
                        {strength.key === 'strong' && t('settings.pwd_strong', { defaultValue: 'Parolă puternică' })}
                      </span>
                    </div>
                  )}

                  {passwordError && (
                    <p className="settings-inline-msg settings-inline-msg--error">{passwordError}</p>
                  )}
                  {passwordMessage && (
                    <p className="settings-inline-msg settings-inline-msg--success">{passwordMessage}</p>
                  )}

                  <div className="settings-form__actions">
                    <button
                      type="submit"
                      disabled={passwordLoading}
                      className="auth-btn auth-btn--primary"
                      style={{ width: 'auto', padding: '9px 18px', fontSize: '14px' }}
                    >
                      {passwordLoading ? t('settings.updating') : t('settings.update_password')}
                    </button>
                  </div>
                </form>
              </div>
            </section>

            {/* Secțiunea 4: Ștergere cont (neutru, fără card roz) */}
            <section className="settings-row settings-row--last">
              <div className="settings-row__meta">
                <h2 className="settings-row__title">{t('settings.danger_zone')}</h2>
                <p className="settings-row__desc">
                  {t('settings.danger_desc', {
                    defaultValue: 'Acțiune ireversibilă asupra contului și datelor asociate.',
                  })}
                </p>
              </div>

              <div className="settings-row__body">
                <p className="settings-danger-copy">
                  {isCandidate
                    ? t('settings.delete_candidate_clean', {
                        defaultValue:
                          'Ștergerea contului elimină permanent profilul tău, aplicațiile trimise, joburile salvate și alertele active.',
                      })
                    : t('settings.delete_employer_clean', {
                        defaultValue:
                          'Ștergerea contului elimină permanent profilul tău, compania asociată, anunțurile publicate și aplicațiile primite.',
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

        {/* Modal confirmare ștergere */}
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
