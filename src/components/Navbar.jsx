import { memo } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from './LanguageSwitcher'
import NotificationsDropdown from './NotificationsDropdown'

function Navbar() {
  const { user, profile } = useAuth()
  const location = useLocation()
  const { t } = useTranslation()

  if (location.pathname === '/auth' || location.pathname === '/reset-password') {
    return null
  }

  let homeLink = user ? '/dashboard' : '/'
  if (profile?.role === 'candidat') {
    homeLink = '/job-board'
  }

  const initials = profile
    ? `${profile.first_name?.[0] || ''}${profile.last_name?.[0] || ''}`.toUpperCase() ||
      (user?.email?.[0] || 'U').toUpperCase()
    : 'U'

  return (
    <header className="dash-topbar">
      <div className="dash-topbar__left">
        <Link to={homeLink} className="dash-topbar__logo">
          zJob
        </Link>
        
        {!user && (
          <nav className="dash-topbar__menu">
            <NavLink to="/job-board" className="public-nav-link">{t('nav.jobs')}</NavLink>
            <NavLink to="/companies" className="public-nav-link">{t('nav.companies', { defaultValue: 'Companies' })}</NavLink>
            <NavLink to="/dashboard" className="public-nav-link">{t('nav.for_employers', { defaultValue: 'For employers' })}</NavLink>
          </nav>
        )}

        {profile?.role === 'candidat' && (
          <nav className="dash-topbar__menu">
            <NavLink 
              to="/dashboard"
              end
              style={({ isActive }) => ({ 
                textDecoration: 'none', 
                color: isActive ? 'var(--c-dark)' : 'var(--c-text-secondary)', 
                fontWeight: isActive ? 700 : 500,
                borderBottom: isActive ? '2px solid var(--c-accent)' : '2px solid transparent',
                paddingBottom: '2px',
                transition: 'all 0.2s'
              })}
            >
              {t('nav.dashboard')}
            </NavLink>
            <NavLink 
              to="/job-board"
              end
              style={({ isActive }) => ({ 
                textDecoration: 'none', 
                color: isActive ? 'var(--c-dark)' : 'var(--c-text-secondary)', 
                fontWeight: isActive ? 700 : 500,
                borderBottom: isActive ? '2px solid var(--c-accent)' : '2px solid transparent',
                paddingBottom: '2px',
                transition: 'all 0.2s'
              })}
            >
              {t('nav.jobs')}
            </NavLink>
            <NavLink 
              to="/applications"
              end
              style={({ isActive }) => ({ 
                textDecoration: 'none', 
                color: isActive ? 'var(--c-dark)' : 'var(--c-text-secondary)', 
                fontWeight: isActive ? 700 : 500,
                borderBottom: isActive ? '2px solid var(--c-accent)' : '2px solid transparent',
                paddingBottom: '2px',
                transition: 'all 0.2s'
              })}
            >
              {t('nav.applications')}
            </NavLink>
            <NavLink 
              to="/alerts"
              end
              style={({ isActive }) => ({ 
                textDecoration: 'none', 
                color: isActive ? 'var(--c-dark)' : 'var(--c-text-secondary)', 
                fontWeight: isActive ? 700 : 500,
                borderBottom: isActive ? '2px solid var(--c-accent)' : '2px solid transparent',
                paddingBottom: '2px',
                transition: 'all 0.2s'
              })}
            >
              {t('nav.alerts')}
            </NavLink>
            <NavLink 
              to="/saved-jobs"
              end
              style={({ isActive }) => ({ 
                textDecoration: 'none', 
                color: isActive ? 'var(--c-dark)' : 'var(--c-text-secondary)', 
                fontWeight: isActive ? 700 : 500,
                borderBottom: isActive ? '2px solid var(--c-accent)' : '2px solid transparent',
                paddingBottom: '2px',
                transition: 'all 0.2s'
              })}
            >
              {t('nav.saved_jobs')}
            </NavLink>
          </nav>
        )}

        {profile?.role === 'angajator' && (
          <nav className="dash-topbar__menu">
            <NavLink 
              to="/dashboard"
              end
              style={({ isActive }) => ({ 
                textDecoration: 'none', 
                color: isActive ? 'var(--c-dark)' : 'var(--c-text-secondary)', 
                fontWeight: isActive ? 700 : 500,
                borderBottom: isActive ? '2px solid var(--c-accent)' : '2px solid transparent',
                paddingBottom: '2px',
                transition: 'all 0.2s'
              })}
            >
              {t('nav.dashboard')}
            </NavLink>
            <NavLink 
              to="/jobs"
              end
              style={({ isActive }) => ({ 
                textDecoration: 'none', 
                color: isActive ? 'var(--c-dark)' : 'var(--c-text-secondary)', 
                fontWeight: isActive ? 700 : 500,
                borderBottom: isActive ? '2px solid var(--c-accent)' : '2px solid transparent',
                paddingBottom: '2px',
                transition: 'all 0.2s'
              })}
            >
              {t('employerJobs.title', 'Joburi')}
            </NavLink>
            <NavLink 
              to="/new"
              end
              style={({ isActive }) => ({ 
                textDecoration: 'none', 
                color: isActive ? 'var(--c-dark)' : 'var(--c-text-secondary)', 
                fontWeight: isActive ? 700 : 500,
                borderBottom: isActive ? '2px solid var(--c-accent)' : '2px solid transparent',
                paddingBottom: '2px',
                transition: 'all 0.2s'
              })}
            >
              {t('dashboard.employer.post_job', 'Postează job')}
            </NavLink>
            <NavLink 
              to="/dashboard/companies"
              end
              style={({ isActive }) => ({ 
                textDecoration: 'none', 
                color: isActive ? 'var(--c-dark)' : 'var(--c-text-secondary)', 
                fontWeight: isActive ? 700 : 500,
                borderBottom: isActive ? '2px solid var(--c-accent)' : '2px solid transparent',
                paddingBottom: '2px',
                transition: 'all 0.2s'
              })}
            >
              {t('dashboard.my_companies', 'Firme')}
            </NavLink>
          </nav>
        )}
      </div>

      <div className="dash-topbar__right" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <LanguageSwitcher />
        {user && profile && <NotificationsDropdown />}
        
        {user ? (
          <>
            <Link to="/dashboard/settings" title="Setări cont" aria-label="Setări cont" className="dash-topbar__settings">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10.2 3.4h3.6l.55 2.2 1.55.9 2.15-.75 1.8 3.12-1.62 1.62v1.8l1.62 1.62-1.8 3.12-2.15-.75-1.55.9-.55 2.2h-3.6l-.55-2.2-1.55-.9-2.15.75-1.8-3.12 1.62-1.62v-1.8L4.15 8.87l1.8-3.12 2.15.75 1.55-.9.55-2.2Z" />
                <circle cx="12" cy="11.4" r="2.7" />
              </svg>
            </Link>
            <Link to="/profile" title={t('nav.my_profile')} className="nav-avatar">
              {initials}
            </Link>
          </>
        ) : (
          <Link to="/auth" className="auth-btn auth-btn--primary nav-auth-btn">
            {t('nav.login')}
          </Link>
        )}
      </div>
    </header>
  )
}

export default memo(Navbar)
