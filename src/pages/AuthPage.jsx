import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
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

/* ─── main component ─── */

export default function AuthPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const authReady = Boolean(supabase)
  const { user, profile, loading: authLoading } = useAuth()
  const [panel, setPanel] = useState(() => searchParams.get('mode') === 'register' ? 'register' : 'login')
  const [role, setRole] = useState(() => searchParams.get('role') === 'angajator' ? 'angajator' : 'candidat')
  const [form, setForm] = useState({ email: '', password: '', firstName: '', lastName: '', companyName: '' })
  const [rememberMe, setRememberMe] = useState(false)
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState(null)

  useEffect(() => {
    // Dacă utilizatorul este deja logat și profilul este încărcat, redirectează-l
    if (user && profile && !authLoading) {
      if (profile.role === 'candidat') {
        navigate('/jobs', { replace: true })
      } else {
        navigate('/dashboard', { replace: true })
      }
    }
  }, [user, profile, authLoading, navigate])

  const handlePanelSwitch = (newPanel) => {
    setPanel(newPanel)
    setFeedback(null)
    setForm((prev) => ({ ...prev, password: '' }))
  }

  const change = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))

  const handleLogin = async (e) => {
    e.preventDefault()
    if (!authReady) {
      setFeedback({ type: 'error', msg: 'Lipsesc variabilele Supabase din .env. Completeaza-le ca sa folosesti login-ul.' })
      return
    }

    if (rememberMe) {
      window.localStorage.setItem('jobusor_remember_me', 'true')
    } else {
      window.localStorage.setItem('jobusor_remember_me', 'false')
    }

    setLoading(true)
    setFeedback(null)
    const { data, error } = await supabase.auth.signInWithPassword({ email: form.email, password: form.password })
    if (error) {
      setFeedback({ type: 'error', msg: error.message })
      setLoading(false)
    } else {
      // Nu facem navigate aici direct către /dashboard. 
      // Efectul de mai sus se va declanșa când `profile` se actualizează și va face redirect-ul corect pe baza rolului.
    }
  }

  const handleRegister = async (e) => {
    e.preventDefault()
    setFeedback(null)
    if (!authReady) {
      setFeedback({ type: 'error', msg: 'Lipsesc variabilele Supabase din .env. Completeaza-le ca sa folosesti inregistrarea.' })
      return
    }
    
    if (form.password.length < 8) {
      setFeedback({ type: 'error', msg: 'Parola trebuie să aibă minim 8 caractere pentru o securitate sporită.' })
      return
    }
    
    // Validare complexitate parolă pentru protecție împotriva atacurilor brute-force / parole slabe
    const hasUpperCase = /[A-Z]/.test(form.password);
    const hasLowerCase = /[a-z]/.test(form.password);
    const hasNumbers = /\d/.test(form.password);
    if (!(hasUpperCase && hasLowerCase && hasNumbers)) {
      setFeedback({ type: 'error', msg: 'Pentru securitatea contului, parola trebuie să conțină cel puțin o literă mică, o literă mare și un număr.' })
      return
    }

    setLoading(true)
    const { data: signUpData, error } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        data: {
          first_name: form.firstName,
          last_name: form.lastName,
          company_name: role === 'angajator' ? form.companyName : undefined,
          role,
        },
      },
    })
    if (error) {
      setFeedback({ type: 'error', msg: error.message })
    } else {
      setFeedback({ type: 'success', msg: 'Cont creat! Verifică emailul pentru a confirma adresa.' })
    }
    setLoading(false)
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()
    if (!authReady) {
      setFeedback({ type: 'error', msg: 'Lipsesc variabilele Supabase din .env.' })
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
      setFeedback({ type: 'success', msg: 'Dacă emailul există, vei primi un link pentru a-ți reseta parola.' })
    }
    setLoading(false)
  }

  return (
    <main className="auth-page">
      <div className="auth-layout">
        <section className="auth-right">
          {/* background decoration */}
          <div className="auth-right__bg" aria-hidden="true" />

          <div className="auth-right__content" style={{ position: 'relative' }}>
            <div className="auth-desktop-lang" style={{ position: 'absolute', top: '24px', right: '24px', zIndex: 10 }}>
              <LanguageSwitcher />
            </div>
            
            {/* alerts */}
            {!authReady && (
              <div className="auth-alert auth-alert--warn">
                Pagina se vede, dar autentificarea are nevoie de fișierul <code>.env</code> completat cu cheile Supabase.
              </div>
            )}
            {feedback && (
              <div className={`auth-alert ${feedback.type === 'error' ? 'auth-alert--error' : 'auth-alert--success'}`}>
                {feedback.msg}
              </div>
            )}

            {/* card wrapper */}
            <div className="auth-card">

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

                    <Field label={t('auth.password_label')}>
                      <Input type="password" name="password" required placeholder={t('auth.password_placeholder')} value={form.password} onChange={change} autoComplete="current-password" />
                    </Field>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '14px', color: 'var(--c-text)' }}>
                        <input 
                          type="checkbox" 
                          checked={rememberMe} 
                          onChange={(e) => setRememberMe(e.target.checked)} 
                          style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: 'var(--c-accent)' }} 
                        />
                        {t('auth.remember_me', 'Ține-mă minte')}
                      </label>
                      <button type="button" className="auth-forgot" onClick={() => handlePanelSwitch('forgot_password')} style={{ margin: 0 }}>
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

                    <button type="submit" disabled={loading} className="auth-btn auth-btn--primary" style={{ marginBottom: '16px' }}>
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

                {panel === 'register' && (
                  <form onSubmit={handleRegister} className="auth-form">
                    <div className="auth-form__header">
                      <h1 className="auth-form__title">{t('auth.create_account')}</h1>
                      <p className="auth-form__desc">{t('auth.role_desc')}</p>
                    </div>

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

                    {/* employer specific field */}
                    {role === 'angajator' && (
                      <div className="auth-employer-section">
                        <Field label={t('auth.company_name_label')}>
                          <Input
                            type="text"
                            name="companyName"
                            required
                            placeholder={t('auth.company_name_placeholder')}
                            value={form.companyName || ''}
                            onChange={change}
                          />
                        </Field>

                        <div className="auth-employer-note">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5"/>
                            <path d="M12 7v6M12 16h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                          </svg>
                          <p>{t('auth.employer_note')}</p>
                        </div>
                      </div>
                    )}

                    {/* name row */}
                    <div className="auth-name-row">
                      <Field label={t('auth.first_name_label')}>
                        <Input type="text" name="firstName" required placeholder={t('auth.first_name_placeholder')} value={form.firstName} onChange={change} />
                      </Field>
                      <Field label={t('auth.last_name_label')}>
                        <Input type="text" name="lastName" required placeholder={t('auth.last_name_placeholder')} value={form.lastName} onChange={change} />
                      </Field>
                    </div>

                    <Field label={t('auth.email_label')}>
                      <Input type="email" name="email" required placeholder={t('auth.email_placeholder')} value={form.email} onChange={change} autoComplete="username" />
                    </Field>

                    <Field label={t('auth.password_label')}>
                      <Input type="password" name="password" minLength={8} required placeholder={t('auth.password_rules')} value={form.password} onChange={change} autoComplete="new-password" />
                    </Field>

                    <button type="submit" disabled={loading} className="auth-btn auth-btn--primary">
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
        </section>
      </div>
    </main>
  )
}
