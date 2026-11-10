import React from 'react'
import LanguageSwitcher from './LanguageSwitcher'
import { useTranslation } from 'react-i18next'

export function LeftPanel() {
  const { t } = useTranslation()
  return (
    <aside className="auth-left">
      <div className="auth-left__logo">
        <div className="auth-left__logo-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="2" y="9" width="20" height="12" rx="2" fill="#0D1B2A" />
            <path d="M8 9V7a4 4 0 0 1 8 0v2" stroke="#0D1B2A" strokeWidth="2" strokeLinecap="round" />
            <circle cx="12" cy="15" r="2" fill="#34D399" />
          </svg>
        </div>
        <span className="auth-left__logo-text">zJob</span>
      </div>

      <div className="auth-left__tagline">
        <h2 className="auth-left__title">
          {t('auth.panel_title_line1')}<br />
          {t('auth.panel_title_line2')} <span className="auth-accent">{t('auth.panel_title_accent')}</span><br />
          {t('auth.panel_title_line3')}
        </h2>
        <p className="auth-left__subtitle">
          {t('auth.panel_subtitle_line1')}<br />
          {t('auth.panel_subtitle_line2')}
        </p>
      </div>

      <div className="auth-left__footer">
        <p className="auth-left__trust">Locul unde candidații și companiile interacționează direct, fără obstacole inutile.</p>
      </div>
    </aside>
  )
}

export function MobileHeader() {
  return (
    <header className="auth-mobile-header">
      <div className="auth-mobile-header__logo">
        <div className="auth-left__logo-icon auth-left__logo-icon--sm">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="2" y="9" width="20" height="12" rx="2" fill="#0D1B2A" />
            <path d="M8 9V7a4 4 0 0 1 8 0v2" stroke="#0D1B2A" strokeWidth="2" strokeLinecap="round" />
            <circle cx="12" cy="15" r="2" fill="#34D399" />
          </svg>
        </div>
        <span className="auth-left__logo-text auth-left__logo-text--sm">
          zJob
        </span>
      </div>
      <div className="auth-mobile-lang">
        <LanguageSwitcher />
      </div>
    </header>
  )
}
