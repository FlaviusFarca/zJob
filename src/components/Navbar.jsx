import { memo, useEffect, useState, useRef } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from './LanguageSwitcher'

function NotificationBell({ profile }) {
  const { t, i18n } = useTranslation()
  const [notifications, setNotifications] = useState([])
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef(null)

  useEffect(() => {
    if (!profile || profile.role !== 'candidat') return

    const fetchNotifs = async () => {
      const { data } = await supabase
        .from('notifications')
        .select('id, title, message, is_read, created_at')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(10)
      if (data) {
        setNotifications(current => {
          const byId = new Map(current.map(notification => [notification.id, notification]))
          data.forEach(notification => byId.set(notification.id, notification))
          return [...byId.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 10)
        })
      }
    }

    fetchNotifs()
    
    const subscription = supabase
      .channel('notifications-channel')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${profile.id}` }, (payload) => {
        if (payload.eventType === 'INSERT') {
          setNotifications(current => [payload.new, ...current.filter(notification => notification.id !== payload.new.id)].slice(0, 10))
        } else if (payload.eventType === 'UPDATE') {
          setNotifications(current => current.map(notification => notification.id === payload.new.id ? payload.new : notification))
        } else if (payload.eventType === 'DELETE') {
          setNotifications(current => current.filter(notification => notification.id !== payload.old.id))
        }
      })
      .subscribe()

    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      supabase.removeChannel(subscription)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [profile?.id, profile?.role])

  const unreadCount = notifications.filter(n => !n.is_read).length

  const handleMarkAsRead = async (id) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id)
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n))
  }

  const markAllAsRead = async () => {
    await supabase.from('notifications').update({ is_read: true }).eq('user_id', profile.id).eq('is_read', false)
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
  }

  const addTestNotification = async () => {
    const testNotif = {
      id: 'test-' + Date.now(),
      title: 'Notificare de test',
      message: 'Aceasta este o notificare de test pentru a verifica campana.',
      is_read: false,
      created_at: new Date().toISOString()
    }
    setNotifications(prev => [testNotif, ...prev.slice(0, 9)])
    setIsOpen(true)
  }

  if (profile.role !== 'candidat') return null

  return (
    <div style={{ position: 'relative' }} ref={dropdownRef}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        style={{ background: 'none', border: 'none', cursor: 'pointer', position: 'relative', padding: '8px' }}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--c-text-secondary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
        </svg>
        {unreadCount > 0 && (
          <span style={{ position: 'absolute', top: '4px', right: '4px', background: 'var(--c-error)', color: '#fff', fontSize: '10px', width: '16px', height: '16px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div style={{ position: 'absolute', top: '45px', right: '0', width: '340px', background: 'var(--c-bg)', border: '1px solid var(--c-border)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-md)', zIndex: 100 }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--c-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4 style={{ margin: 0, fontSize: '14px' }}>{t('nav.notifications')}</h4>
            {unreadCount > 0 && (
              <button onClick={markAllAsRead} style={{ background: 'none', border: 'none', color: 'var(--c-accent)', fontSize: '12px', cursor: 'pointer' }}>
                {t('nav.mark_all_read')}
              </button>
            )}
          </div>
          <div style={{ maxHeight: '340px', overflowY: 'auto' }}>
            {notifications.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--c-text-secondary)', fontSize: '13px' }}>
                {t('nav.no_notifications')}
                <button onClick={addTestNotification} style={{ marginTop: '12px', background: 'var(--c-accent)', color: '#fff', border: 'none', borderRadius: '6px', padding: '8px 16px', fontSize: '12px', cursor: 'pointer' }}>
                  {t('nav.add_test_notification')}
                </button>
              </div>
            ) : (
              notifications.map(n => (
                <div key={n.id} style={{ padding: '12px 16px', borderBottom: '1px solid var(--c-border)', background: n.is_read ? 'transparent' : 'rgba(52, 211, 153, 0.05)', display: 'flex', gap: '12px' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--c-dark)', marginBottom: '4px' }}>{n.title}</div>
                    <div style={{ fontSize: '12px', color: 'var(--c-text-secondary)', marginBottom: '8px' }}>{n.message}</div>
                    <div style={{ fontSize: '10px', color: 'var(--c-text-secondary)' }}>{new Date(n.created_at).toLocaleString(i18n.resolvedLanguage === 'en' ? 'en-GB' : 'ro-RO')}</div>
                  </div>
                  {!n.is_read && (
                    <button onClick={() => handleMarkAsRead(n.id)} style={{ background: 'none', border: 'none', color: 'var(--c-accent)', cursor: 'pointer' }} title={t('nav.mark_read')} aria-label={t('nav.mark_read')}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="8"/></svg>
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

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
    ? `${profile.first_name?.[0] || ''}${profile.last_name?.[0] || ''}`.toUpperCase()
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
        {user && profile && <NotificationBell profile={profile} />}
        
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
