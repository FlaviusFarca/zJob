import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from '../components/LanguageSwitcher'
import { LeftPanel, MobileHeader } from '../components/AuthShared'

export default function ResetPasswordPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState(null)
  
  // Opțional, ne putem asigura că utilizatorul este pe fluxul de recovery
  useEffect(() => {
    const hash = window.location.hash
    if (!hash || !hash.includes('type=recovery')) {
      // Daca nu e link de recovery, e posibil sa fi ajuns aici din greseala
      // dar il lasam sa isi schimbe parola daca e deja autentificat
    }
  }, [])

  const handleUpdatePassword = async (e) => {
    e.preventDefault()
    setLoading(true)
    setFeedback(null)

    if (password.length < 8) {
      setFeedback({ type: 'error', msg: 'Parola trebuie să aibă minim 8 caractere.' })
      setLoading(false)
      return
    }

    const { error } = await supabase.auth.updateUser({
      password: password
    })
    
    if (error) {
      setFeedback({ type: 'error', msg: error.message })
    } else {
      setFeedback({ type: 'success', msg: 'Parola a fost actualizată! Acum te poți autentifica.' })
      setPassword('')
      // Dupa 3 secunde il trimitem la login
      setTimeout(() => {
        // Deconectam utilizatorul, deoarece pe link-ul de resetare este conectat automat, dar vrem sa ii cerem sa se logheze iar, sau pur si simplu il trimitem pe home si va fi deja logat.
        navigate('/auth')
      }, 3000)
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
