import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

const CONSENT_KEY = 'zjob_cookie_consent'

export default function CookieConsent({ onConsentChange }) {
  const { t, i18n } = useTranslation()
  const [show, setShow] = useState(false)
  const [settings, setSettings] = useState({ necessary: true, analytics: false, marketing: false })

  useEffect(() => {
    const stored = localStorage.getItem(CONSENT_KEY)
    if (!stored) {
      setShow(true)
    } else {
      try {
        const parsed = JSON.parse(stored)
        setSettings(parsed)
        onConsentChange?.(parsed)
      } catch {}
    }
  }, [onConsentChange])

  const acceptAll = () => {
    const next = { necessary: true, analytics: true, marketing: true }
    localStorage.setItem(CONSENT_KEY, JSON.stringify(next))
    setSettings(next)
    setShow(false)
    onConsentChange?.(next)
  }

  const rejectOptional = () => {
    const next = { necessary: true, analytics: false, marketing: false }
    localStorage.setItem(CONSENT_KEY, JSON.stringify(next))
    setSettings(next)
    setShow(false)
    onConsentChange?.(next)
  }

  const saveSettings = () => {
    localStorage.setItem(CONSENT_KEY, JSON.stringify(settings))
    setShow(false)
    onConsentChange?.(settings)
  }

  const toggle = (key) => {
    setSettings(prev => ({ ...prev, [key]: !prev[key] }))
  }

  if (!show) return null

  return (
    <div className="cookie-banner">
      <div className="cookie-banner__content">
        <div className="cookie-banner__text">
          <h3>Cookie-uri</h3>
          <p>
            Site-ul folosește cookie-uri pentru a funcționa corect, pentru statistici și pentru marketing. Poți alege ce tipuri de cookie-uri să îți activăm. <Link to="/cookie-uri">Află mai multe</Link>
          </p>
        </div>
        <div className="cookie-banner__settings">
          <div className="cookie-setting">
            <label>
              <input
                type="checkbox"
                checked={settings.necessary}
                disabled
                readOnly
              />
              {t('legal.necessary')}
            </label>
            <span className="cookie-setting__desc">{t('legal.necessary_copy')}</span>
          </div>
          <div className="cookie-setting">
            <label>
              <input
                type="checkbox"
                checked={settings.analytics}
                onChange={() => toggle('analytics')}
              />
              {t('legal.analytics')}
            </label>
            <span className="cookie-setting__desc">{t('legal.analytics_copy')}</span>
          </div>
          <div className="cookie-setting">
            <label>
              <input
                type="checkbox"
                checked={settings.marketing}
                onChange={() => toggle('marketing')}
              />
              {t('legal.marketing')}
            </label>
            <span className="cookie-setting__desc">{t('legal.marketing_copy')}</span>
          </div>
        </div>
        <div className="cookie-banner__actions">
          <button type="button" onClick={rejectOptional} className="cookie-btn cookie-btn--outline">
            {t('legal.reject')}
          </button>
          <button type="button" onClick={saveSettings} className="cookie-btn cookie-btn--save">
            {t('legal.save_settings')}
          </button>
          <button type="button" onClick={acceptAll} className="cookie-btn cookie-btn--primary">
            {t('legal.accept')}
          </button>
        </div>
      </div>
    </div>
  )
}
