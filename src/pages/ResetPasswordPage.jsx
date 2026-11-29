import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { mapAuthError } from '../lib/auth'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from '../components/LanguageSwitcher'
import { LeftPanel, MobileHeader } from '../components/AuthShared'

export default function ResetPasswordPage() {
  const { t, i18n } = useTranslation()
  const resolvedLang = i18n.resolvedLanguage?.startsWith('en') ? 'en' : 'ro'
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [hasSession, setHasSession] = useState(true)

  useEffect(() => {
    if (!supabase) return
    let mounted = true
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) setHasSession(Boolean(data?.session))
    })
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (mounted && (event === 'PASSWORD_RECOVERY' || session)) {
        setHasSession(true)
      }
    })
    return () => {
      mounted = false
      listener?.subscription?.unsubscribe()
    }
  }, [])

  const handleUpdatePassword = async (e) => {
    e.preventDefault()
    if (!supabase) {
      setFeedback({ type: 'error', msg: mapAuthError({}, t, resolvedLang) })
      return
    }
    if (!hasSession) {
      setFeedback({ type: 'error', msg: 'Link-ul de resetare a expirat sau este invalid. Solicită un nou link.' })
      return
    }
    setLoading(true)
    setFeedback(null)

    const trimmed = password.trim()
    if (trimmed.length < 8 || trimmed.length > 128) {
      setFeedback({ type: 'error', msg: 'Parola trebuie să aibă între 8 și 128 de caractere.' })
      setLoading(false)
      return
    }

    const { error } = await supabase.auth.updateUser({
      password: trimmed,
    })

    if (error) {
      setFeedback({ type: 'error', msg: mapAuthError(error, t, resolvedLang) })
    } else {
      await supabase.auth.signOut({ scope: 'global' })
      setFeedback({ type: 'success', msg: 'Parola a fost actualizată! Toate sesiunile active au fost închise. Te poți autentifica acum.' })
      setPassword('')
      setTimeout(() => {
        navigate('/auth', { replace: true })
      }, 2500)
    }
    setLoading(false)
  }

  return (
    <main className="auth-page">
      <div className="auth-layout">
        <LeftPanel />

        <section className="auth-right">
          {/* background decoration */}
          <div className="auth-right__bg" aria-hidden="true">
            <div className="auth-right__bg-dots" />
            <div className="auth-right__bg-ring auth-right__bg-ring--1" />
            <div className="auth-right__bg-ring auth-right__bg-ring--2" />
            <div className="auth-right__bg-ring auth-right__bg-ring--3" />
            <div className="auth-right__bg-ring auth-right__bg-ring--4" />
            <div className="auth-right__bg-fade" />
            <div className="auth-right__bg-glow" />
          </div>

          <div className="auth-right__content" style={{ position: 'relative' }}>
            <div className="auth-desktop-lang" style={{ position: 'absolute', top: '24px', right: '24px', zIndex: 10 }}>
              <LanguageSwitcher />
            </div>

            <MobileHeader />

            {feedback && (
              <div className={`auth-alert ${feedback.type === 'error' ? 'auth-alert--error' : 'auth-alert--success'}`}>
                {feedback.msg}
              </div>
            )}

            <div className="auth-card">
              <div className="auth-form-area">
                <form onSubmit={handleUpdatePassword} className="auth-form">
                  <div className="auth-form__header">
                    <div className="auth-badge">
                      <span className="auth-badge__dot" />
                      {t('auth.reset_badge', 'Resetare')}
                    </div>
                    <h1 className="auth-form__title">{t('auth.reset_title', 'Alege o nouă parolă')}</h1>
                    <p className="auth-form__desc">{t('auth.reset_desc', 'Introdu mai jos noua ta parolă. Asigură-te că este sigură.')}</p>
                  </div>

                  <div className="auth-field">
                    <label className="auth-field__label" htmlFor="reset-password">{t('auth.new_password_label', 'Noua Parolă')}</label>
                    <input 
                      id="reset-password"
                      type="password" 
                      required 
                      placeholder={t('auth.password_rules', 'Minim 8 caractere')} 
                      value={password} 
                      onChange={(e) => setPassword(e.target.value)}
                      className="auth-input"
                    />
                  </div>

                  <button type="submit" disabled={loading} className="auth-btn auth-btn--primary">
                    {loading ? t('auth.loading', 'Se încarcă...') : t('auth.update_password_btn', 'Actualizează Parola')}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
