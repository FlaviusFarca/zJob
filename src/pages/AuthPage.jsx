import { useState, useEffect, useRef, useId } from 'react'
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { useTranslation, Trans } from 'react-i18next'
import HCaptcha from '@hcaptcha/react-hcaptcha'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../lib/AuthProvider'
import LanguageSwitcher from '../components/LanguageSwitcher'
import {
  normalizeEmail,
  getSafeRedirectPath,
  mapAuthError,
  signInUser,
  signUpUser,
  resendConfirmationEmail,
  requestPasswordReset,
  signOutUser,
} from '../lib/auth'

const HCAPTCHA_SITEKEY = import.meta.env.VITE_HCAPTCHA_SITEKEY || ''
const EMAIL_COOLDOWN_SECONDS = 60

/* ─── primitive reutilizabile ─── */

function Field({ label, id: providedId, children }) {
  const generatedId = useId()
  const fieldId = providedId || generatedId

  return (
    <div className="auth-field">
      <label className="auth-field__label" htmlFor={fieldId}>{label}</label>
      {children(fieldId)}
    </div>
  )
}

function Input(props) {
  return <input {...props} className="auth-input" />
}

function PasswordField({
  label,
  labelAction,
  name,
  value,
  onChange,
  placeholder,
  autoComplete,
  minLength,
  show,
  onToggle,
  showLabel,
  hideLabel,
  hint,
}) {
  const inputId = useId()
  return (
    <div className="auth-field">
      {labelAction ? (
        <div className="auth-field__label-row">
          <label className="auth-field__label" htmlFor={inputId}>{label}</label>
          {labelAction}
        </div>
      ) : (
        <label className="auth-field__label" htmlFor={inputId}>{label}</label>
      )}
      <div className="auth-password-wrap">
        <input
          id={inputId}
          type={show ? 'text' : 'password'}
          name={name}
          required
          minLength={minLength}
          maxLength={128}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          className="auth-input auth-input--password"
        />
        <button
          type="button"
          className="auth-password-toggle"
          onClick={onToggle}
          aria-pressed={show}
          aria-label={show ? hideLabel : showLabel}
          title={show ? hideLabel : showLabel}
        >
          {show ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-6.94" />
              <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19" />
              <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>
      {hint}
    </div>
  )
}

function CaptchaBox({ captchaRef, captchaLang, onVerify, onClear }) {
  if (!HCAPTCHA_SITEKEY) return null
  return (
    <div className="auth-captcha">
      <HCaptcha
        key={captchaLang}
        ref={captchaRef}
        sitekey={HCAPTCHA_SITEKEY}
        languageOverride={captchaLang}
        onVerify={onVerify}
        onExpire={onClear}
        onError={onClear}
      />
    </div>
  )
}

/* ─── sub-formulare ─── */

function LoginForm({ form, onChange, onSubmit, loading, showPassword, onTogglePassword, onSwitchPanel, captchaNode, t }) {
  return (
    <form onSubmit={onSubmit} className="auth-form">
      <div className="auth-form__header">
        <h1 className="auth-form__title">{t('auth.welcome_back')}</h1>
        <p className="auth-form__desc">{t('auth.login_desc')}</p>
      </div>

      <Field label={t('auth.email_label')}>
        {(id) => (
          <Input
            id={id}
            type="email"
            name="email"
            required
            maxLength={254}
            placeholder={t('auth.email_placeholder')}
            value={form.email}
            onChange={onChange}
            autoComplete="username"
          />
        )}
      </Field>

      <PasswordField
        label={t('auth.password_label')}
        labelAction={(
          <button
            type="button"
            disabled={loading}
            className="auth-forgot"
            onClick={() => onSwitchPanel('forgot_password')}
          >
            {t('auth.forgot_password')}
          </button>
        )}
        name="password"
        value={form.password}
        onChange={onChange}
        placeholder={t('auth.password_placeholder')}
        autoComplete="current-password"
        show={showPassword}
        onToggle={onTogglePassword}
        showLabel={t('auth.show_password')}
        hideLabel={t('auth.hide_password')}
      />

      {captchaNode}

      <button type="submit" disabled={loading} aria-busy={loading} className="auth-btn auth-btn--primary">
        {loading ? t('auth.loading') : t('auth.login_btn')}
      </button>

      <p className="auth-switch">
        {t('auth.no_account')}{' '}
        <button
          type="button"
          disabled={loading}
          onClick={() => onSwitchPanel('register')}
          className="auth-switch__link"
        >
          {t('auth.create_one_free')}
        </button>
      </p>
    </form>
  )
}

function RegisterForm({
  role,
  onRoleChange,
  form,
  onChange,
  onSubmit,
  loading,
  showPassword,
  onTogglePassword,
  onSwitchPanel,
  captchaNode,
  t,
}) {
  const candidateRadioRef = useRef(null)
  const employerRadioRef = useRef(null)
  const passwordValid = form.password.trim().length >= 8

  const handleRoleKeyDown = (e) => {
    if (loading) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault()
      const nextRole = role === 'candidat' ? 'angajator' : 'candidat'
      onRoleChange(nextRole)
      if (nextRole === 'candidat') {
        candidateRadioRef.current?.focus()
      } else {
        employerRadioRef.current?.focus()
      }
    }
  }

  return (
    <form onSubmit={onSubmit} className="auth-form">
      <div className="auth-form__header">
        <h1 className="auth-form__title">{t('auth.create_account')}</h1>
        <p className="auth-form__desc">{t('auth.role_desc')}</p>
      </div>

      <div
        className="auth-tabs"
        role="radiogroup"
        aria-label={t('auth.account_type_aria')}
        onKeyDown={handleRoleKeyDown}
      >
        <button
          ref={candidateRadioRef}
          type="button"
          role="radio"
          aria-checked={role === 'candidat'}
          tabIndex={role === 'candidat' ? 0 : -1}
          disabled={loading}
          onClick={() => onRoleChange('candidat')}
          className={`auth-tab ${role === 'candidat' ? 'auth-tab--active' : ''}`}
        >
          {role === 'candidat' && <span className="auth-tab__check" aria-hidden="true" />}
          <span className="auth-tab__icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </span>
          <span className="auth-tab__content">
            <strong className="auth-tab__title">{t('auth.role_candidate')}</strong>
            <span className="auth-tab__subtitle">{t('auth.role_candidate_sub')}</span>
          </span>
        </button>

        <button
          ref={employerRadioRef}
          type="button"
          role="radio"
          aria-checked={role === 'angajator'}
          tabIndex={role === 'angajator' ? 0 : -1}
          disabled={loading}
          onClick={() => onRoleChange('angajator')}
          className={`auth-tab ${role === 'angajator' ? 'auth-tab--active' : ''}`}
        >
          {role === 'angajator' && <span className="auth-tab__check" aria-hidden="true" />}
          <span className="auth-tab__icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M9 22V12h6v10" />
              <path d="M8 7h.01M12 7h.01M16 7h.01" />
            </svg>
          </span>
          <span className="auth-tab__content">
            <strong className="auth-tab__title">{t('auth.role_employer')}</strong>
            <span className="auth-tab__subtitle">{t('auth.role_employer_sub')}</span>
          </span>
        </button>
      </div>

      {role === 'candidat' ? (
        <div className="auth-name-row">
          <Field label={t('auth.first_name_label')}>
            {(id) => (
              <Input
                id={id}
                type="text"
                name="firstName"
                required
                maxLength={100}
                placeholder={t('auth.first_name_placeholder')}
                value={form.firstName}
                onChange={onChange}
                autoComplete="given-name"
              />
            )}
          </Field>
          <Field label={t('auth.last_name_label')}>
            {(id) => (
              <Input
                id={id}
                type="text"
                name="lastName"
                required
                maxLength={100}
                placeholder={t('auth.last_name_placeholder')}
                value={form.lastName}
                onChange={onChange}
                autoComplete="family-name"
              />
            )}
          </Field>
        </div>
      ) : (
        <Field label={t('auth.company_name_label')}>
          {(id) => (
            <Input
              id={id}
              type="text"
              name="companyName"
              required
              maxLength={100}
              placeholder={t('auth.company_name_placeholder')}
              value={form.companyName}
              onChange={onChange}
              autoComplete="organization"
            />
          )}
        </Field>
      )}

      <Field label={t('auth.email_label')}>
        {(id) => (
          <Input
            id={id}
            type="email"
            name="email"
            required
            maxLength={254}
            placeholder={t('auth.email_placeholder')}
            value={form.email}
            onChange={onChange}
            autoComplete="username"
          />
        )}
      </Field>

      <PasswordField
        label={t('auth.password_label')}
        name="password"
        value={form.password}
        onChange={onChange}
        minLength={8}
        placeholder={t('auth.password_rules')}
        autoComplete="new-password"
        show={showPassword}
        onToggle={onTogglePassword}
        showLabel={t('auth.show_password')}
        hideLabel={t('auth.hide_password')}
        hint={(
          <div className={`auth-password-hint ${passwordValid ? 'auth-password-hint--valid' : ''}`}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {passwordValid ? (
                <polyline points="20 6 9 17 4 12" />
              ) : (
                <circle cx="12" cy="12" r="9" />
              )}
            </svg>
            <span>{t('auth.password_rule_min')}</span>
          </div>
        )}
      />

      {captchaNode}

      <button type="submit" disabled={loading} aria-busy={loading} className="auth-btn auth-btn--primary auth-btn--spaced">
        {loading ? t('auth.loading') : t('auth.create_account_btn')}
      </button>

      <p className="auth-gdpr">
        <Trans
          i18nKey="auth.gdpr_notice"
          components={{
            terms: <Link to="/termeni" target="_blank" rel="noopener noreferrer" className="auth-gdpr__link" />,
            privacy: <Link to="/confidentialitate" target="_blank" rel="noopener noreferrer" className="auth-gdpr__link" />,
          }}
        />
      </p>

      <p className="auth-switch">
        {t('auth.already_have_account')}{' '}
        <button
          type="button"
          disabled={loading}
          onClick={() => onSwitchPanel('login')}
          className="auth-switch__link"
        >
          {t('auth.login_link')}
        </button>
      </p>
    </form>
  )
}

function ForgotPasswordForm({ email, onChange, onSubmit, loading, cooldown, onSwitchPanel, captchaNode, t }) {
  const isDisabled = loading || cooldown > 0
  return (
    <form onSubmit={onSubmit} className="auth-form">
      <div className="auth-form__header">
        <h1 className="auth-form__title">{t('auth.forgot_title')}</h1>
        <p className="auth-form__desc">{t('auth.forgot_desc')}</p>
      </div>

      <Field label={t('auth.email_label')}>
        {(id) => (
          <Input
            id={id}
            type="email"
            name="email"
            required
            maxLength={254}
            placeholder={t('auth.email_placeholder')}
            value={email}
            onChange={onChange}
            autoComplete="username"
          />
        )}
      </Field>

      {captchaNode}

      <button type="submit" disabled={isDisabled} aria-busy={loading} className="auth-btn auth-btn--primary auth-btn--spaced">
        {loading
          ? t('auth.sending')
          : cooldown > 0
            ? t('auth.send_link_cooldown', { seconds: cooldown })
            : t('auth.send_link_btn')}
      </button>

      <button
        type="button"
        disabled={loading}
        onClick={() => onSwitchPanel('login')}
        className="auth-btn auth-btn--secondary"
      >
        {t('auth.back_to_login')}
      </button>
    </form>
  )
}

/* ─── componenta principală ─── */

export default function AuthPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const authReady = Boolean(supabase)
  const { user, profile, loading: authLoading, refreshProfile } = useAuth()

  const captchaRef = useRef(null)
  const alertRef = useRef(null)
  const [captchaToken, setCaptchaToken] = useState('')
  const [panel, setPanel] = useState(() => {
    const mode = searchParams.get('mode')
    if (mode === 'register' || mode === 'forgot_password') return mode
    return 'login'
  })
  const [role, setRole] = useState(() => (searchParams.get('role') === 'angajator' ? 'angajator' : 'candidat'))
  const [form, setForm] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    companyName: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [retryingProfile, setRetryingProfile] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [pendingEmail, setPendingEmail] = useState('')
  const [cooldown, setCooldown] = useState(0)

  const resolvedLang = i18n.resolvedLanguage || i18n.language || 'en'
  const captchaLang = String(resolvedLang).toLowerCase().startsWith('ro') ? 'ro' : 'en'

  useEffect(() => {
    setCaptchaToken('')
  }, [captchaLang])

  useEffect(() => {
    if (cooldown <= 0) return undefined
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  useEffect(() => {
    if (feedback?.type === 'error') {
      alertRef.current?.focus()
    }
  }, [feedback])

  useEffect(() => {
    const urlMode = searchParams.get('mode')
    const urlRole = searchParams.get('role')
    const nextPanel = urlMode === 'register' || urlMode === 'forgot_password' ? urlMode : 'login'
    const nextRole = urlRole === 'angajator' ? 'angajator' : 'candidat'

    setPanel((prev) => (prev === 'verify_email' ? prev : nextPanel))
    setRole(nextRole)
  }, [searchParams])

  const updateUrlParams = (nextPanel, nextRole) => {
    const nextParams = new URLSearchParams(searchParams)
    if (nextPanel === 'register') {
      nextParams.set('mode', 'register')
      nextParams.set('role', nextRole)
    } else if (nextPanel === 'forgot_password') {
      nextParams.set('mode', 'forgot_password')
      nextParams.delete('role')
    } else {
      nextParams.set('mode', 'login')
      nextParams.delete('role')
    }
    setSearchParams(nextParams, { replace: false })
  }

  const resetCaptcha = () => {
    setCaptchaToken('')
    captchaRef.current?.resetCaptcha()
  }

  const requireCaptcha = () => {
    if (!HCAPTCHA_SITEKEY) {
      setFeedback({ type: 'error', msg: t('auth.err_captcha_config') })
      return false
    }

    if (captchaToken) return true
    setFeedback({ type: 'error', msg: t('auth.err_captcha_required') })
    return false
  }

  useEffect(() => {
    if (!authReady || authLoading) return

    if (user && profile) {
      const defaultDest = profile.role === 'candidat' ? '/job-board' : '/dashboard'
      const fromState = location.state?.from
      const statePath = fromState?.pathname
        ? `${fromState.pathname}${fromState.search || ''}${fromState.hash || ''}`
        : null
      const rawNext = searchParams.get('next') || statePath
      const destination = getSafeRedirectPath(rawNext, defaultDest)
      navigate(destination, { replace: true })
      return
    }

    if (user && !profile) {
      setLoading(false)
    }
  }, [user, profile, authLoading, navigate, authReady, searchParams, location.state])

  const handlePanelSwitch = (newPanel, options = {}) => {
    if (loading) return
    setPanel(newPanel)
    setFeedback(null)
    setShowPassword(false)
    resetCaptcha()
    if (!options.preserveForm) {
      setPendingEmail('')
      setForm((prev) => ({ ...prev, password: '' }))
    }
    if (newPanel !== 'verify_email') {
      updateUrlParams(newPanel, role)
    }
  }

  const handleRoleChange = (nextRole) => {
    if (loading) return
    setRole(nextRole)
    updateUrlParams('register', nextRole)
  }

  const change = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))

  const handleLogin = async (e) => {
    e.preventDefault()
    if (loading) return
    if (!authReady) {
      setFeedback({ type: 'error', msg: t('auth.env_missing_login') })
      return
    }
    if (!requireCaptcha()) return

    setLoading(true)
    setFeedback(null)
    try {
      const { error } = await signInUser({
        email: normalizeEmail(form.email),
        password: form.password,
        captchaToken,
      })
      if (error) {
        setFeedback({ type: 'error', msg: mapAuthError(error, t, resolvedLang) })
        setLoading(false)
      }
    } catch {
      setFeedback({ type: 'error', msg: mapAuthError({}, t, resolvedLang) })
      setLoading(false)
    } finally {
      resetCaptcha()
    }
  }

  const handleRegister = async (e) => {
    e.preventDefault()
    if (loading) return
    setFeedback(null)
    if (!authReady) {
      setFeedback({ type: 'error', msg: t('auth.env_missing_register') })
      return
    }

    if (role === 'candidat' && (!form.firstName.trim() || !form.lastName.trim())) {
      setFeedback({ type: 'error', msg: t('auth.fill_required') })
      return
    }

    if (role === 'angajator' && !form.companyName.trim()) {
      setFeedback({ type: 'error', msg: t('auth.company_name_required') })
      return
    }

    if (form.password.trim().length < 8) {
      setFeedback({ type: 'error', msg: t('auth.password_min') })
      return
    }

    if (!requireCaptcha()) return

    setLoading(true)
    try {
      const normalized = normalizeEmail(form.email)
      const { data, error } = await signUpUser({
        email: normalized,
        password: form.password,
        role,
        firstName: form.firstName,
        lastName: form.lastName,
        companyName: form.companyName,
        captchaToken,
      })

      if (error) {
        setFeedback({ type: 'error', msg: mapAuthError(error, t, resolvedLang) })
        return
      }

      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        // Avoid email enumeration: show the same verification screen as a fresh signup
        setPendingEmail(normalized)
        setPanel('verify_email')
        return
      }

      if (!data?.session) {
        setPendingEmail(normalized)
        setPanel('verify_email')
      }
    } catch {
      setFeedback({ type: 'error', msg: mapAuthError({}, t, resolvedLang) })
    } finally {
      resetCaptcha()
      setLoading(false)
    }
  }

  const handleResend = async () => {
    if (!pendingEmail || loading || cooldown > 0) return
    if (!requireCaptcha()) return

    setLoading(true)
    setFeedback(null)
    try {
      const { error } = await resendConfirmationEmail(pendingEmail, captchaToken)
      if (error) {
        setFeedback({ type: 'error', msg: mapAuthError(error, t, resolvedLang) })
      } else {
        setCooldown(EMAIL_COOLDOWN_SECONDS)
        setFeedback({ type: 'success', msg: t('auth.resend_success') })
      }
    } catch {
      setFeedback({ type: 'error', msg: mapAuthError({}, t, resolvedLang) })
    } finally {
      resetCaptcha()
      setLoading(false)
    }
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()
    if (loading || cooldown > 0) return
    if (!authReady) {
      setFeedback({ type: 'error', msg: t('auth.env_missing_generic') })
      return
    }
    if (!requireCaptcha()) return

    setLoading(true)
    setFeedback(null)
    try {
      const { error } = await requestPasswordReset(normalizeEmail(form.email), captchaToken)
      if (error) {
        setFeedback({ type: 'error', msg: mapAuthError(error, t, resolvedLang) })
      } else {
        setCooldown(EMAIL_COOLDOWN_SECONDS)
        setFeedback({ type: 'success', msg: t('auth.reset_sent') })
      }
    } catch {
      setFeedback({ type: 'error', msg: mapAuthError({}, t, resolvedLang) })
    } finally {
      resetCaptcha()
      setLoading(false)
    }
  }

  const handleRetryProfile = async () => {
    if (retryingProfile) return
    setRetryingProfile(true)
    try {
      if (refreshProfile) {
        await refreshProfile()
      } else {
        window.location.reload()
      }
    } finally {
      setRetryingProfile(false)
    }
  }

  if (authLoading || (user && profile)) {
    return (
      <main className="auth-page">
        <div className="auth-shell auth-shell--loading">
          <div role="status" aria-live="polite" className="auth-loading-text">
            {t('auth.loading')}
          </div>
        </div>
      </main>
    )
  }

  const captchaNode = (
    <CaptchaBox
      captchaRef={captchaRef}
      captchaLang={captchaLang}
      onVerify={(token) => {
        setCaptchaToken(token)
        setFeedback((prev) => (prev?.type === 'error' ? null : prev))
      }}
      onClear={() => setCaptchaToken('')}
    />
  )

  return (
    <main className="auth-page">
      <div className="auth-shell">
        <Link to="/" className="auth-back-home">
          <span aria-hidden="true">←</span> {t('auth.back_to_home')}
        </Link>

        <div className="auth-content">
          <div className="auth-card">
            <header className="auth-topbar auth-card__topbar">
              <Link to="/" className="auth-topbar__logo" aria-label="zJob">
                <span className="auth-topbar__logo-text">zJob</span>
              </Link>
              <div className="auth-topbar__actions">
                <LanguageSwitcher />
              </div>
            </header>

            {!authReady && (
              <div role="alert" className="auth-alert auth-alert--warn">
                {t('auth.env_missing_generic')}
              </div>
            )}

            {feedback && (
              <div
                ref={alertRef}
                tabIndex={feedback.type === 'error' ? -1 : undefined}
                role={feedback.type === 'error' ? 'alert' : 'status'}
                className={`auth-alert ${feedback.type === 'error' ? 'auth-alert--error' : 'auth-alert--success'}`}
              >
                {feedback.msg}
              </div>
            )}

            <div className="auth-form-area">
              {user && !profile ? (
                <div className="auth-form">
                  <div className="auth-form__header">
                    <h1 className="auth-form__title">{t('auth.profile_error_title')}</h1>
                    <p className="auth-form__desc">{t('auth.profile_load_error')}</p>
                  </div>
                  <button
                    type="button"
                    disabled={retryingProfile}
                    aria-busy={retryingProfile}
                    onClick={handleRetryProfile}
                    className="auth-btn auth-btn--primary auth-btn--spaced"
                  >
                    {retryingProfile ? t('auth.loading') : t('auth.retry_btn')}
                  </button>
                  <button
                    type="button"
                    disabled={retryingProfile}
                    onClick={() => signOutUser()}
                    className="auth-btn auth-btn--secondary"
                  >
                    {t('auth.logout_btn')}
                  </button>
                </div>
              ) : panel === 'verify_email' ? (
                <div className="auth-form">
                  <div className="auth-form__header">
                    <h1 className="auth-form__title">{t('auth.verify_email_title')}</h1>
                    <p className="auth-form__desc">
                      {t('auth.verify_email_desc', { email: pendingEmail })}
                    </p>
                  </div>

                  {captchaNode}

                  <button
                    type="button"
                    disabled={loading || cooldown > 0}
                    aria-busy={loading}
                    onClick={handleResend}
                    className="auth-btn auth-btn--primary auth-btn--spaced"
                  >
                    {loading
                      ? t('auth.sending')
                      : cooldown > 0
                        ? t('auth.resend_cooldown', { seconds: cooldown })
                        : t('auth.resend_email_btn')}
                  </button>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handlePanelSwitch('register', { preserveForm: true })}
                    className="auth-btn auth-btn--secondary"
                  >
                    {t('auth.edit_email_btn')}
                  </button>

                  <p className="auth-switch">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handlePanelSwitch('login')}
                      className="auth-switch__link"
                    >
                      {t('auth.back_to_login')}
                    </button>
                  </p>
                </div>
              ) : panel === 'login' ? (
                <LoginForm
                  form={form}
                  onChange={change}
                  onSubmit={handleLogin}
                  loading={loading}
                  showPassword={showPassword}
                  onTogglePassword={() => setShowPassword((v) => !v)}
                  onSwitchPanel={handlePanelSwitch}
                  captchaNode={captchaNode}
                  t={t}
                />
              ) : panel === 'forgot_password' ? (
                <ForgotPasswordForm
                  email={form.email}
                  onChange={change}
                  onSubmit={handleResetPassword}
                  loading={loading}
                  cooldown={cooldown}
                  onSwitchPanel={handlePanelSwitch}
                  captchaNode={captchaNode}
                  t={t}
                />
              ) : (
                <RegisterForm
                  role={role}
                  onRoleChange={handleRoleChange}
                  form={form}
                  onChange={change}
                  onSubmit={handleRegister}
                  loading={loading}
                  showPassword={showPassword}
                  onTogglePassword={() => setShowPassword((v) => !v)}
                  onSwitchPanel={handlePanelSwitch}
                  captchaNode={captchaNode}
                  t={t}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
