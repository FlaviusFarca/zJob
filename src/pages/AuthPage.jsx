import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import LanguageSwitcher from '../components/LanguageSwitcher'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/AuthProvider'

/* ─── reusable form primitives ─── */

function Field({ label, children }) {
  const fieldId = children.props.id || `auth-${children.props.name}`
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

function PasswordField({ label, name, value, onChange, placeholder, autoComplete, show, onToggle, showLabel, hideLabel }) {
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
          minLength={8}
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

function StepIndicator({ step, total, label }) {
  return (
    <div className="auth-step-indicator" aria-label={label}>
      <span className="auth-step-indicator__label">{label}</span>
      <div className="auth-step-indicator__bars" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`auth-step-indicator__bar${i < step ? ' auth-step-indicator__bar--active' : ''}`} />
        ))}
      </div>
    </div>
  )
}

/* ─── main component ─── */

export default function AuthPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const authReady = Boolean(supabase)
  const { user, profile, loading: authLoading } = useAuth()
  const [panel, setPanel] = useState(() => searchParams.get('mode') === 'register' ? 'register' : 'login')
  const [role, setRole] = useState(() => searchParams.get('role') === 'angajator' ? 'angajator' : 'candidat')
  const [registerStep, setRegisterStep] = useState(1)
  const [form, setForm] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    companyName: '',
    companyWebsite: '',
    companySize: '',
    companyIndustry: '',
    companyLocation: ''
  })
  const [rememberMe, setRememberMe] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState(null)

  useEffect(() => {
    if (!authReady || authLoading) return

    if (user && profile) {
      if (profile.role === 'candidat') {
        navigate('/job-board', { replace: true })
      } else {
        navigate('/dashboard', { replace: true })
      }
      return
    }

    if (user && !profile) {
      setLoading(false)
      setFeedback({ type: 'error', msg: t('auth.profile_load_error') })
    }
  }, [user, profile, authLoading, navigate, authReady, t])

  const handlePanelSwitch = (newPanel) => {
    setPanel(newPanel)
    setRegisterStep(1)
    setFeedback(null)
    setShowPassword(false)
    setForm((prev) => ({ ...prev, password: '' }))
  }

  const change = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))

  const nextStep = () => {
    if (registerStep === 1) {
      if (!form.email || !form.password) {
        setFeedback({ type: 'error', msg: t('auth.fill_required') })
        return
      }
      if (form.password.length < 8) {
        setFeedback({ type: 'error', msg: t('auth.password_min') })
        return
      }
    }
    setRegisterStep(2)
    setFeedback(null)
  }

  const prevStep = () => {
    setRegisterStep(1)
    setFeedback(null)
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    if (!authReady) {
      setFeedback({ type: 'error', msg: t('auth.env_missing_login') })
      return
    }

    if (rememberMe) {
      window.localStorage.setItem('jobusor_remember_me', 'true')
    } else {
      window.localStorage.setItem('jobusor_remember_me', 'false')
    }

    setLoading(true)
    setFeedback(null)
    const { error } = await supabase.auth.signInWithPassword({ email: form.email, password: form.password })
    if (error) {
      setFeedback({ type: 'error', msg: error.message })
      setLoading(false)
    }
    // Pe succes, AuthProvider încarcă profilul; efectul de mai sus face redirect sau oprește loading-ul dacă profilul lipsește.
  }

  const handleRegisterStep1Submit = (e) => {
    e.preventDefault()
    nextStep()
  }

  const handleRegister = async (e, skipCompanyParam = false) => {
    e.preventDefault()
    setFeedback(null)
    if (!authReady) {
      setFeedback({ type: 'error', msg: t('auth.env_missing_register') })
      return
    }

    if (form.password.length < 8) {
      setFeedback({ type: 'error', msg: t('auth.password_min') })
      return
    }

    const shouldSkip = Boolean(skipCompanyParam)
    if (role === 'angajator' && !shouldSkip && !form.companyName.trim()) {
      setFeedback({ type: 'error', msg: t('auth.company_name_required') })
      return
    }

    setLoading(true)
    const { error } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        data: {
          first_name: role === 'angajator' ? '' : form.firstName,
          last_name: role === 'angajator' ? '' : form.lastName,
          company_name: role === 'angajator' && !shouldSkip ? form.companyName : undefined,
          company_website: role === 'angajator' && !shouldSkip ? form.companyWebsite : undefined,
          company_size: role === 'angajator' && !shouldSkip ? form.companySize : undefined,
          company_industry: role === 'angajator' && !shouldSkip ? form.companyIndustry : undefined,
          company_location: role === 'angajator' && !shouldSkip ? form.companyLocation : undefined,
          role,
          company_profile_complete: role === 'angajator' ? !shouldSkip : true,
        },
      },
    })
    if (error) {
      setFeedback({ type: 'error', msg: error.message })
    } else {
      setFeedback({ type: 'success', msg: t('auth.register_success') })
    }
    setLoading(false)
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()
    if (!authReady) {
      setFeedback({ type: 'error', msg: t('auth.env_missing_generic') })
      return
    }
    setLoading(true)
    setFeedback(null)
    const { error } = await supabase.auth.resetPasswordForEmail(form.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) {
      setFeedback({ type: 'error', msg: error.message })
    } else {
      setFeedback({ type: 'success', msg: t('auth.reset_sent') })
    }
    setLoading(false)
  }

  const companySizes = [
    { label: t('auth.company_size_1_10', '1-10 angajați'), value: '1-10' },
    { label: t('auth.company_size_11_50', '11-50 angajați'), value: '11-50' },
    { label: t('auth.company_size_51_200', '51-200 angajați'), value: '51-200' },
    { label: t('auth.company_size_201_500', '201-500 angajați'), value: '201-500' },
    { label: t('auth.company_size_500_plus', '500+ angajați'), value: '500+' },
  ]

  const industries = [
    { label: t('auth.industry_it', 'Tehnologia informației'), value: 'it' },
    { label: t('auth.industry_finance', 'Finanțe și bancaritate'), value: 'finance' },
    { label: t('auth.industry_marketing', 'Marketing și publicitate'), value: 'marketing' },
    { label: t('auth.industry_healthcare', 'Sănătate și farmacie'), value: 'healthcare' },
    { label: t('auth.industry_education', 'Educație'), value: 'education' },
    { label: t('auth.industry_retail', 'Comerțul cu amănuntul'), value: 'retail' },
    { label: t('auth.industry_engineering', 'Inginerie și producție'), value: 'engineering' },
    { label: t('auth.industry_other', 'Altele'), value: 'other' },
  ]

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

            {/* alerts */}
            {!authReady && (
              <div className="auth-alert auth-alert--warn">
                {t('auth.env_missing_generic')}
              </div>
            )}
            {feedback && (
              <div className={`auth-alert ${feedback.type === 'error' ? 'auth-alert--error' : 'auth-alert--success'}`}>
                {feedback.msg}
              </div>
            )}

            {/* form area */}
            <div className="auth-form-area">
              {panel === 'login' && (
                <form onSubmit={handleLogin} className="auth-form">
                  <div className="auth-form__header">
                    <h1 className="auth-form__title">{t('auth.welcome_back')}</h1>
                    <p className="auth-form__desc">{t('auth.login_desc')}</p>
                  </div>

                  <Field label={t('auth.email_label')}>
                    <Input type="email" name="email" required placeholder={t('auth.email_placeholder')} value={form.email} onChange={change} autoComplete="username" />
                  </Field>

                  <PasswordField
                    label={t('auth.password_label')}
                    name="password"
                    value={form.password}
                    onChange={change}
                    placeholder={t('auth.password_placeholder')}
                    autoComplete="current-password"
                    show={showPassword}
                    onToggle={() => setShowPassword((v) => !v)}
                    showLabel={t('auth.show_password')}
                    hideLabel={t('auth.hide_password')}
                  />

                  <div className="auth-form__row">
                    <label className="auth-checkbox">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                      />
                      <span>{t('auth.remember_me')}</span>
                    </label>
                    <button type="button" className="auth-forgot" onClick={() => handlePanelSwitch('forgot_password')}>
                      {t('auth.forgot_password')}
                    </button>
                  </div>

                  <button type="submit" disabled={loading} className="auth-btn auth-btn--primary">
                    {loading ? t('auth.loading') : t('auth.login_btn')}
                  </button>

                  <div className="auth-divider">
                    <div className="auth-divider__line" />
                    <span className="auth-divider__text">{t('auth.or')}</span>
                    <div className="auth-divider__line" />
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePanelSwitch('register')}
                    className="auth-btn auth-btn--secondary"
                  >
                    {t('auth.register_free_btn')}
                  </button>
                </form>
              )}

              {panel === 'forgot_password' && (
                <form onSubmit={handleResetPassword} className="auth-form">
                  <div className="auth-form__header">
                    <h1 className="auth-form__title">{t('auth.forgot_title')}</h1>
                    <p className="auth-form__desc">{t('auth.forgot_desc')}</p>
                  </div>

                  <Field label={t('auth.email_label')}>
                    <Input type="email" name="email" required placeholder={t('auth.email_placeholder')} value={form.email} onChange={change} />
                  </Field>

                  <button type="submit" disabled={loading} className="auth-btn auth-btn--primary auth-btn--spaced">
                    {loading ? t('auth.sending') : t('auth.send_link_btn')}
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePanelSwitch('login')}
                    className="auth-btn auth-btn--secondary"
                  >
                    {t('auth.back_to_login')}
                  </button>
                </form>
              )}

              {panel === 'register' && registerStep === 1 && (
                <form onSubmit={handleRegisterStep1Submit} className="auth-form">
                  <div className="auth-form__header">
                    <h1 className="auth-form__title">{t('auth.create_account')}</h1>
                    <p className="auth-form__desc">{t('auth.role_desc')}</p>
                  </div>

                  <StepIndicator step={1} total={2} label={t('auth.step_indicator', { step: 1, total: 2 })} />

                  {/* modern role tabs */}
                  <div className="auth-tabs" role="tablist" aria-label="Tip cont">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={role === 'candidat'}
                      onClick={() => setRole('candidat')}
                      className={`auth-tab ${role === 'candidat' ? 'auth-tab--active' : ''}`}
                    >
                      <div className="auth-tab__content">
                        <strong className="auth-tab__title">{t('auth.role_candidate')}</strong>
                        <span className="auth-tab__subtitle">{t('auth.role_candidate_sub')}</span>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={role === 'angajator'}
                      onClick={() => setRole('angajator')}
                      className={`auth-tab ${role === 'angajator' ? 'auth-tab--active' : ''}`}
                    >
                      <div className="auth-tab__content">
                        <strong className="auth-tab__title">{t('auth.role_employer')}</strong>
                        <span className="auth-tab__subtitle">{t('auth.role_employer_sub')}</span>
                      </div>
                    </button>
                  </div>

                  <Field label={t('auth.email_label')}>
                    <Input type="email" name="email" required placeholder={t('auth.email_placeholder')} value={form.email} onChange={change} autoComplete="username" />
                  </Field>

                  <PasswordField
                    label={t('auth.password_label')}
                    name="password"
                    value={form.password}
                    onChange={change}
                    placeholder={t('auth.password_rules')}
                    autoComplete="new-password"
                    show={showPassword}
                    onToggle={() => setShowPassword((v) => !v)}
                    showLabel={t('auth.show_password')}
                    hideLabel={t('auth.hide_password')}
                  />

                  <div className="auth-form__actions">
                    <button
                      type="submit"
                      disabled={loading}
                      className="auth-btn auth-btn--primary"
                    >
                      {t('auth.next_step')} →
                    </button>
                  </div>

                  <p className="auth-switch">
                    {t('auth.already_have_account')}{' '}
                    <button
                      type="button"
                      onClick={() => handlePanelSwitch('login')}
                      className="auth-switch__link"
                    >
                      {t('auth.login_link')}
                    </button>
                  </p>
                </form>
              )}

              {panel === 'register' && registerStep === 2 && role === 'angajator' && (
                <form onSubmit={(e) => handleRegister(e, false)} className="auth-form">
                  <button type="button" onClick={prevStep} className="auth-back-link">
                    ← {t('auth.back_to_account')}
                  </button>

                  <div className="auth-form__header">
                    <h1 className="auth-form__title">{t('auth.company_setup_title')}</h1>
                    <p className="auth-form__desc">{t('auth.company_setup_desc')}</p>
                  </div>

                  <StepIndicator step={2} total={2} label={t('auth.step_indicator', { step: 2, total: 2 })} />

                  <Field label={t('auth.company_name_label')}>
                    <Input
                      type="text"
                      name="companyName"
                      required
                      placeholder={t('auth.company_name_placeholder')}
                      value={form.companyName}
                      onChange={change}
                    />
                  </Field>

                  <Field label={t('auth.company_website')}>
                    <Input
                      type="url"
                      name="companyWebsite"
                      placeholder="https://www.companie.ro"
                      value={form.companyWebsite}
                      onChange={change}
                    />
                  </Field>

                  <Field label={t('auth.company_size')}>
                    <select name="companySize" className="auth-input" value={form.companySize} onChange={change}>
                      <option value="">{t('auth.company_size_placeholder')}</option>
                      {companySizes.map((size) => (
                        <option key={size.value} value={size.value}>{size.label}</option>
                      ))}
                    </select>
                  </Field>

                  <Field label={t('auth.company_industry')}>
                    <select name="companyIndustry" className="auth-input" value={form.companyIndustry} onChange={change}>
                      <option value="">{t('auth.company_industry_placeholder')}</option>
                      {industries.map((ind) => (
                        <option key={ind.value} value={ind.value}>{ind.label}</option>
                      ))}
                    </select>
                  </Field>

                  <Field label={t('auth.company_location')}>
                    <Input
                      type="text"
                      name="companyLocation"
                      placeholder="Cluj-Napoca, România"
                      value={form.companyLocation}
                      onChange={change}
                    />
                  </Field>

                  <button type="submit" disabled={loading} className="auth-btn auth-btn--primary auth-btn--spaced">
                    {loading ? t('auth.loading') : t('auth.finish_setup')}
                  </button>

                  <p className="auth-switch">
                    {t('auth.company_setup_later')}{' '}
                    <button
                      type="button"
                      onClick={(e) => handleRegister(e, true)}
                      className="auth-switch__link"
                    >
                      {t('auth.skip_for_now')}
                    </button>
                  </p>
                </form>
              )}

              {panel === 'register' && registerStep === 2 && role === 'candidat' && (
                <form onSubmit={(e) => handleRegister(e, false)} className="auth-form">
                  <button type="button" onClick={prevStep} className="auth-back-link">
                    ← {t('auth.back_to_account')}
                  </button>

                  <div className="auth-form__header">
                    <h1 className="auth-form__title">{t('auth.create_account')}</h1>
                    <p className="auth-form__desc">{t('auth.role_desc')}</p>
                  </div>

                  <StepIndicator step={2} total={2} label={t('auth.step_indicator', { step: 2, total: 2 })} />

                  <div className="auth-name-row">
                    <Field label={t('auth.first_name_label')}>
                      <Input type="text" name="firstName" required placeholder={t('auth.first_name_placeholder')} value={form.firstName} onChange={change} />
                    </Field>
                    <Field label={t('auth.last_name_label')}>
                      <Input type="text" name="lastName" required placeholder={t('auth.last_name_placeholder')} value={form.lastName} onChange={change} />
                    </Field>
                  </div>

                  <button type="submit" disabled={loading} className="auth-btn auth-btn--primary auth-btn--spaced">
                    {loading ? t('auth.loading') : t('auth.create_account_btn')}
                  </button>

                  <p className="auth-switch">
                    {t('auth.already_have_account')}{' '}
                    <button
                      type="button"
                      onClick={() => handlePanelSwitch('login')}
                      className="auth-switch__link"
                    >
                      {t('auth.login_link')}
                    </button>
                  </p>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
