import React from 'react'
import LanguageSwitcher from './LanguageSwitcher'

export function LeftPanel() {
  return (
    <aside className="auth-left">
      <svg className="auth-left__art" viewBox="0 0 520 760" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path d="M520 118H356c-38 0-68 30-68 68v75c0 35-28 63-63 63H0" />
        <path d="M520 426H382c-34 0-62 28-62 62v46c0 36-29 65-65 65H0" />
        <path d="M520 653H366c-36 0-65 29-65 65v42" />
        <circle cx="356" cy="118" r="5" /><circle cx="225" cy="324" r="5" />
        <circle cx="382" cy="426" r="5" /><circle cx="255" cy="599" r="5" />
        <circle cx="366" cy="653" r="5" />
        <path className="auth-left__art-rule" d="M52 0v760M468 0v760" />
      </svg>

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
          Găsește jobul<br />
          perfect <span className="auth-accent">mai ușor</span><br />
          ca niciodată.
        </h2>
        <p className="auth-left__subtitle">
          Conectăm talente cu companii care contează.<br />
          Fără birocrație, fără complicații.
        </p>
      </div>

      <div className="auth-stats">
        <div className="auth-stats__header">
          <span className="auth-stats__badge">Statistici platformă</span>
          <div className="auth-stats__live">
            <span className="auth-stats__live-dot" />
            Live
          </div>
        </div>
        <div className="auth-stats__grid">
          {[
            { num: '2.4k', label: 'Joburi active', trend: '+12%' },
            { num: '840', label: 'Companii', trend: '+5%' },
            { num: '98%', label: 'Satisfacție', trend: '+1%' },
          ].map((stat, i) => (
            <div key={stat.label} className={`auth-stats__item ${i > 0 ? 'auth-stats__item--bordered' : ''}`}>
              <div className="auth-stats__num">{stat.num}</div>
              <div className="auth-stats__label">{stat.label}</div>
              <div className="auth-stats__trend">{stat.trend} ↑</div>
            </div>
          ))}
        </div>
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
