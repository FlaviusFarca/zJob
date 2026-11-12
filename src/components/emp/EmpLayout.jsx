import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../lib/AuthProvider'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Panou', icon: 'home' },
  { to: '/dashboard/company/new', label: 'Adaugă firmă', icon: 'plus' },
  { to: '/jobs', label: 'Joburi', icon: 'briefcase' },
  { to: '/new', label: 'Postează job', icon: 'plus' },
  { to: '/dashboard/settings', label: 'Setări', icon: 'settings' },
]

const ICONS = {
  home: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
  ),
  building: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><path d="M9 9V7h6v2M9 15h6v2M12 10v8"/></svg>
  ),
  plus: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
  ),
  briefcase: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v16"/></svg>
  ),
  settings: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82-.33l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1.51-1m2.83-3.33a1.65 1.65 0 0 0-1.82-1.51 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82-.33l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1.51-1z"/></svg>
  ),
}

export default function EmpLayout({ children, title, subtitle }) {
  const { user, profile, signOut } = useAuth()
  const location = useLocation()

  const isActive = (to) => location.pathname === to

  const initials = profile
    ? `${profile.first_name?.[0] || ''}${profile.last_name?.[0] || ''}`.toUpperCase()
    : 'U'

  return (
    <div className="emp-layout">
      <header className="emp-layout__topbar">
        <div className="emp-layout__brand">
          <Link to="/dashboard" className="emp-layout__brand-link">
            <span className="emp-layout__brand-icon" style={{ background: 'var(--c-accent)', color: '#fff' }}>{ICONS.briefcase}</span>
            <span className="emp-layout__brand-text">zJob</span>
          </Link>
        </div>

        <nav className="emp-layout__topbar-nav">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`emp-layout__topbar-item${isActive(item.to) ? ' emp-layout__topbar-item--active' : ''}`}
            >
              <span className="emp-layout__topbar-icon">{ICONS[item.icon] || ICONS.home}</span>
              <span className="emp-layout__topbar-label">{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="emp-layout__topbar-right">
          <div className="emp-layout__user">
            <span className="emp-layout__avatar" style={{ background: 'var(--c-accent)', color: '#fff' }}>
              {initials}
            </span>
          </div>
          <button className="emp-layout__signout" onClick={signOut}>
            <span className="emp-layout__signout-icon">🚪</span>
            <span className="emp-layout__signout-label">Deconectare</span>
          </button>
        </div>
      </header>

      <main className="emp-layout__main">
        {title && (
          <header className="emp-layout__header">
            <div className="emp-layout__header-left">
              <h1 className="emp-layout__title">{title}</h1>
              {subtitle && <p className="emp-layout__subtitle">{subtitle}</p>}
            </div>
            <div className="emp-layout__header-right">
              <div className="emp-layout__user">
                <span className="emp-layout__avatar" style={{ background: 'var(--c-accent)', color: '#fff' }}>
                  {initials}
                </span>
              </div>
            </div>
          </header>
        )}
        <div className="emp-layout__content">{children}</div>
      </main>
    </div>
  )
}
