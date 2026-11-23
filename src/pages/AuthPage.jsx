import { useState, useEffect, useRef, isValidElement } from 'react'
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

/* ─── primitive reutilizabile ─── */

function Field({ label, htmlFor, children }) {
  const childId = isValidElement(children)
    ? children.props.id || (children.props.name ? `auth-${children.props.name}` : undefined)
    : undefined
  const fieldId = htmlFor || childId

  return (
    <div className="auth-field">
      <label className="auth-field__label" htmlFor={fieldId}>{label}</label>
      {children}
    </div>
  )
}

function Input(props) {
  return <input {...props} id={props.id || `auth-${props.name}`} className="auth-input" />
}

function PasswordField({
  label,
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
}) {
  const inputId = `auth-${name}`
  return (
    <div className="auth-field">
      <label className="auth-field__label" htmlFor={inputId}>{label}</label>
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
    </div>
  )
}

function CaptchaBox({ captchaRef, lang, onVerify, onClear }) {
  if (!HCAPTCHA_SITEKEY) return null
  const captchaLang = String(lang).toLowerCase().startsWith('ro') ? 'ro' : 'en'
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
        <Input
          type="email"
          name="email"
          required
          maxLength={254}
          placeholder={t('auth.email_placeholder')}
          value={form.email}
          onChange={onChange}
          autoComplete="username"
        />
      </Field>

      <PasswordField
        label={t('auth.password_label')}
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

      <div className="auth-form__row auth-form__row--end">
        <button
          type="button"
          disabled={loading}
          className="auth-forgot"
          onClick={() => onSwitchPanel('forgot_password')}
        >
          {t('auth.forgot_password')}
        </button>
      </div>

      {captchaNode}

      <button type="submit" disabled={loading} aria-busy={loading} className="auth-btn auth-btn--primary">
        {loading ? t('auth.loading') : t('auth.login_btn')}
      </button>

      <div className="auth-divider">
        <div className="auth-divider__line" />
        <span className="auth-divider__text">{t('auth.or')}</span>
        <div className="auth-divider__line" />
      </div>

      <button
        type="button"
        disabled={loading}
        onClick={() => onSwitchPanel('register')}
        className="auth-btn auth-btn--secondary"
      >
        {t('auth.register_free_btn')}
      </button>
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
  isRo,
  t,
}) {
  const candidateRadioRef = useRef(null)
  const employerRadioRef = useRef(null)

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
        aria-label={t('auth.account_type_aria', isRo ? 'Tip cont' : 'Account type')}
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
          <span className="auth-tab__content">
            <strong className="auth-tab__title">{t('auth.role_employer')}</strong>
            <span className="auth-tab__subtitle">{t('auth.role_employer_sub')}</span>
          </span>
        </button>
      </div>

      {role === 'candidat' ? (
        <div className="auth-name-row">
          <Field label={t('auth.first_name_label')}>
            <Input
              type="text"
              name="firstName"
              required
              maxLength={100}
              placeholder={t('auth.first_name_placeholder')}
              value={form.firstName}
              onChange={onChange}
              autoComplete="given-name"
            />
          </Field>
          <Field label={t('auth.last_name_label')}>
            <Input
              type="text"
              name="lastName"
              required
              maxLength={100}
              placeholder={t('auth.last_name_placeholder')}
              value={form.lastName}
              onChange={onChange}
              autoComplete="family-name"
            />
          </Field>
        </div>
      ) : (
        <Field label={t('auth.company_name_label')}>
          <Input
            type="text"
            name="companyName"
            required
            maxLength={100}
            placeholder={t('auth.company_name_placeholder')}
            value={form.companyName}
            onChange={onChange}
            autoComplete="organization"
          />
        </Field>
      )}

      <Field label={t('auth.email_label')}>
        <Input
          type="email"
          name="email"
          required
          maxLength={254}
          placeholder={t('auth.email_placeholder')}
          value={form.email}
          onChange={onChange}
          autoComplete="username"
        />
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
      />

      {captchaNode}

      <button type="submit" disabled={loading} aria-busy={loading} className="auth-btn auth-btn--primary auth-btn--spaced">
        {loading ? t('auth.loading') : t('auth.create_account_btn')}
      </button>

      <p className="auth-gdpr">
        <Trans
          i18nKey="auth.gdpr_notice"
          defaults={
            isRo
              ? 'Prin crearea contului accepți <terms>Termenii</terms> și <privacy>Politica de confidențialitate</privacy>.'
              : 'By creating an account, you agree to the <terms>Terms</terms> and <privacy>Privacy Policy</privacy>.'
          }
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

function ForgotPasswordForm({ email, onChange, onSubmit, loading, onSwitchPanel, captchaNode, t }) {
  return (
    <form onSubmit={onSubmit} className="auth-form">
      <div className="auth-form__header">
        <h1 className="auth-form__title">{t('auth.forgot_title')}</h1>
        <p className="auth-form__desc">{t('auth.forgot_desc')}</p>
      </div>

      <Field label={t('auth.email_label')}>
        <Input
          type="email"
          name="email"
          required
          maxLength={254}
          placeholder={t('auth.email_placeholder')}
          value={email}
          onChange={onChange}
          autoComplete="username"
        />
      </Field>

      {captchaNode}

      <button type="submit" disabled={loading} aria-busy={loading} className="auth-btn auth-btn--primary auth-btn--spaced">
        {loading ? t('auth.sending') : t('auth.send_link_btn')}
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
  const [searchParams] = useSearchParams()
  const authReady = Boolean(supabase)
  const { user, profile, loading: authLoading, refreshProfile } = useAuth()

  const captchaRef = useRef(null)
  const [captchaToken, setCaptchaToken] = useState('')
  const [panel, setPanel] = useState(() => (searchParams.get('mode') === 'register' ? 'register' : 'login'))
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

  const isRo = String(i18n.language).toLowerCase().startsWith('ro')

  const resetCaptcha = () => {
    setCaptchaToken('')
    captchaRef.current?.resetCaptcha()
  }

  const requireCaptcha = () => {
    if (!HCAPTCHA_SITEKEY) {
      setFeedback({
        type: 'error',
        msg: t(
          'auth.err_captcha_config',
          isRo
            ? 'Verificarea de securitate nu este configurată (lipsește VITE_HCAPTCHA_SITEKEY).'
            : 'Security verification is not configured (missing VITE_HCAPTCHA_SITEKEY).'
        ),
      })
      return false
    }

    if (captchaToken) return true
    setFeedback({
      type: 'error',
      msg: t(
        'auth.err_captcha_required',
        isRo
          ? 'Te rugăm să bifezi verificarea de securitate înainte de a continua.'
          : 'Please complete the security check before continuing.'
      ),
    })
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
        email: form.email,
        password: form.password,
        captchaToken,
      })
      if (error) {
        setFeedback({ type: 'error', msg: mapAuthError(error, t, i18n.language) })
        setLoading(false)
      }
    } catch {
      setFeedback({ type: 'error', msg: mapAuthError({}, t, i18n.language) })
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
      setFeedback({
        type: 'error',
        msg: t('auth.fill_required', isRo ? 'Completează prenumele și numele.' : 'Please enter your first and last name.'),
      })
      return
    }

    if (role === 'angajator' && !form.companyName.trim()) {
      setFeedback({ type: 'error', msg: t('auth.company_name_required') })
      return
    }

    if (form.password.trim().length < 8) {
      setFeedback({
        type: 'error',
        msg: t(
          'auth.password_min',
          isRo
            ? 'Parola trebuie să aibă cel puțin 8 caractere (fără spații goale la început/sfârșit).'
            : 'Password must be at least 8 characters long (excluding leading/trailing spaces).'
        ),
      })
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
        setFeedback({ type: 'error', msg: mapAuthError(error, t, i18n.language) })
        return
      }

      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setFeedback({ type: 'error', msg: mapAuthError({ code: 'user_already_exists' }, t, i18n.language) })
        return
      }

      if (!data?.session) {
        setPendingEmail(normalized)
        setPanel('verify_email')
      }
    } catch {
      setFeedback({ type: 'error', msg: mapAuthError({}, t, i18n.language) })
    } finally {
      resetCaptcha()
      setLoading(false)
    }
  }

  const handleResend = async () => {
    if (!pendingEmail || loading) return
    if (!requireCaptcha()) return

    setLoading(true)
    setFeedback(null)
    try {
      const { error } = await resendConfirmationEmail(pendingEmail, captchaToken)
      if (error) {
        setFeedback({ type: 'error', msg: mapAuthError(error, t, i18n.language) })
      } else {
        setFeedback({
          type: 'success',
          msg: t(
            'auth.resend_success',
            isRo ? 'Emailul de confirmare a fost retrimis.' : 'Confirmation email resent.'
          ),
        })
      }
    } catch {
      setFeedback({ type: 'error', msg: mapAuthError({}, t, i18n.language) })
    } finally {
      resetCaptcha()
      setLoading(false)
    }
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()
    if (loading) return
    if (!authReady) {
      setFeedback({ type: 'error', msg: t('auth.env_missing_generic') })
      return
    }
    if (!requireCaptcha()) return

    setLoading(true)
    setFeedback(null)
    try {
      const { error } = await requestPasswordReset(form.email, captchaToken)
      if (error) {
        setFeedback({ type: 'error', msg: mapAuthError(error, t, i18n.language) })
      } else {
        setFeedback({ type: 'success', msg: t('auth.reset_sent') })
      }
    } catch {
      setFeedback({ type: 'error', msg: mapAuthError({}, t, i18n.language) })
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
            {t('auth.loading', isRo ? 'Se încarcă...' : 'Loading...')}
          </div>
        </div>
      </main>
    )
  }

  const captchaNode = (
    <CaptchaBox
      captchaRef={captchaRef}
      lang={i18n.language}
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
                    <h1 className="auth-form__title">
                      {t('auth.profile_error_title', isRo ? 'Nu am putut încărca profilul' : 'Could not load profile')}
                    </h1>
                    <p className="auth-form__desc">{t('auth.profile_load_error')}</p>
                  </div>
                  <button
                    type="button"
                    disabled={retryingProfile}
                    aria-busy={retryingProfile}
                    onClick={handleRetryProfile}
                    className="auth-btn auth-btn--primary auth-btn--spaced"
                  >
                    {retryingProfile
                      ? t('auth.loading', isRo ? 'Se încarcă...' : 'Loading...')
                      : t('auth.retry_btn', isRo ? 'Încearcă din nou' : 'Try again')}
                  </button>
                  <button
                    type="button"
                    disabled={retryingProfile}
                    onClick={() => signOutUser()}
                    className="auth-btn auth-btn--secondary"
                  >
                    {t('auth.logout_btn', isRo ? 'Deconectare' : 'Sign out')}
                  </button>
                </div>
              ) : panel === 'verify_email' ? (
                <div className="auth-form">
                  <div className="auth-form__header">
                    <h1 className="auth-form__title">
                      {t('auth.verify_email_title', isRo ? 'Verifică-ți emailul' : 'Check your email')}
                    </h1>
                    <p className="auth-form__desc">
                      {t('auth.verify_email_desc', {
                        email: pendingEmail,
                        defaultValue: isRo
                          ? `Am trimis un link de confirmare la ${pendingEmail}. Accesează-l pentru a activa contul.`
                          : `We sent a confirmation link to ${pendingEmail}. Open it to activate your account.`,
                      })}
                    </p>
                  </div>

                  {captchaNode}

                  <button
                    type="button"
                    disabled={loading}
                    aria-busy={loading}
                    onClick={handleResend}
                    className="auth-btn auth-btn--primary auth-btn--spaced"
                  >
                    {loading ? t('auth.sending') : t('auth.resend_email_btn', isRo ? 'Retrimite emailul' : 'Resend email')}
                  </button>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handlePanelSwitch('register', { preserveForm: true })}
                    className="auth-btn auth-btn--secondary"
                  >
                    {t('auth.edit_email_btn', isRo ? 'Modifică adresa de email' : 'Edit email address')}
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
                  onSwitchPanel={handlePanelSwitch}
                  captchaNode={captchaNode}
                  t={t}
                />
              ) : (
                <RegisterForm
                  role={role}
                  onRoleChange={(nextRole) => !loading && setRole(nextRole)}
                  form={form}
                  onChange={change}
                  onSubmit={handleRegister}
                  loading={loading}
                  showPassword={showPassword}
                  onTogglePassword={() => setShowPassword((v) => !v)}
                  onSwitchPanel={handlePanelSwitch}
                  captchaNode={captchaNode}
                  isRo={isRo}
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
