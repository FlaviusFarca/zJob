import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { supabase } from '../lib/supabaseClient'
import { getSafeRedirectPath } from '../lib/auth'
import { useAuth } from '../lib/AuthProvider'

function formatRelativeTime(dateStr, lang = 'ro') {
  if (!dateStr) return ''
  const diffSec = Math.round((new Date(dateStr).getTime() - Date.now()) / 1000)
  const absSec = Math.abs(diffSec)
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })

  if (absSec < 60) return rtf.format(diffSec, 'second')
  const diffMin = Math.round(diffSec / 60)
  if (Math.abs(diffMin) < 60) return rtf.format(diffMin, 'minute')
  const diffHour = Math.round(diffMin / 60)
  if (Math.abs(diffHour) < 24) return rtf.format(diffHour, 'hour')
  const diffDay = Math.round(diffHour / 24)
  if (Math.abs(diffDay) < 7) return rtf.format(diffDay, 'day')

  return new Date(dateStr).toLocaleDateString(lang === 'en' ? 'en-GB' : 'ro-RO', {
    day: 'numeric',
    month: 'short',
  })
}

function NotificationTypeIcon({ type, link }) {
  const resolvedType =
    type ||
    (link?.includes('/alerts')
      ? 'alert'
      : link?.includes('/applications')
        ? 'application'
        : 'info')

  switch (resolvedType) {
    case 'interview':
      return (
        <span className="notif-item__icon notif-item__icon--purple" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
        </span>
      )
    case 'accepted':
    case 'application':
      return (
        <span className="notif-item__icon notif-item__icon--green" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </span>
      )
    case 'alert':
      return (
        <span className="notif-item__icon notif-item__icon--amber" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
        </span>
      )
    default:
      return (
        <span className="notif-item__icon notif-item__icon--blue" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4M12 8h.01" />
          </svg>
        </span>
      )
  }
}

export default function NotificationsDropdown() {
  const { profile } = useAuth()
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const lang = i18n.resolvedLanguage?.split('-')[0] || 'ro'

  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState('all') // 'all' | 'unread'
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const containerRef = useRef(null)

  const unreadCount = notifications.filter((n) => !n.is_read).length

  const fetchNotifications = useCallback(async () => {
    if (!profile?.id) return
    setLoading(true)
    const { data, error } = await supabase
      .from('notifications')
      .select('id, title, message, type, link, is_read, created_at')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(25)

    if (!error && data) {
      setNotifications(data)
    }
    setLoading(false)
  }, [profile?.id])

  useEffect(() => {
    fetchNotifications()
  }, [fetchNotifications])

  // Actualizare live prin Supabase Realtime
  useEffect(() => {
    if (!profile?.id) return undefined
    const channel = supabase
      .channel(`notifications:${profile.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${profile.id}`,
        },
        () => {
          fetchNotifications()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [profile?.id, fetchNotifications])

  // Închidere la click în exterior sau Escape
  useEffect(() => {
    if (!open) return undefined
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const handleMarkAsRead = async (notif) => {
    if (!notif.is_read) {
      setNotifications((prev) =>
        prev.map((item) => (item.id === notif.id ? { ...item, is_read: true } : item))
      )
      await supabase.from('notifications').update({ is_read: true }).eq('id', notif.id)
    }
    if (notif.link) {
      setOpen(false)
      const safeLink = getSafeRedirectPath(notif.link, '/dashboard')
      navigate(safeLink)
    }
  }

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || !profile?.id) return
    setNotifications((prev) => prev.map((item) => ({ ...item, is_read: true })))
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', profile.id)
      .eq('is_read', false)
  }

  const handleDeleteNotification = async (e, id) => {
    e.stopPropagation()
    setNotifications((prev) => prev.filter((item) => item.id !== id))
    await supabase.from('notifications').delete().eq('id', id)
  }

  const handleAddTestNotification = async () => {
    if (!profile?.id) return
    setErrorMsg('')

    const { data, error } = await supabase
      .from('notifications')
      .insert({
        user_id: profile.id,
        title: t('notifications.test_title', { defaultValue: 'Aplicație vizualizată' }),
        message: t('notifications.test_body', {
          defaultValue: 'TechNova SRL ți-a vizualizat profilul pentru Frontend Developer.',
        }),
        type: 'application',
        link: profile.role === 'angajator' ? '/employer/applications' : '/applications',
        is_read: false,
      })
      .select()
      .single()

    if (error) {
      console.error('Insert notification error:', error)
      setErrorMsg(error.message)
      return
    }

    if (data) {
      setNotifications((prev) => [data, ...prev])
    }
  }

  const displayedNotifications =
    filter === 'unread' ? notifications.filter((n) => !n.is_read) : notifications

  return (
    <div className="notif-wrapper" ref={containerRef}>
      <button
        type="button"
        className={`notif-bell-btn ${open ? 'notif-bell-btn--active' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-label={t('notifications.title', { defaultValue: 'Notifications' })}
        aria-expanded={open}
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="notif-bell-btn__badge">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="notif-popover" role="dialog" aria-label={t('notifications.title', { defaultValue: 'Notifications' })}>
          <div className="notif-popover__header">
            <div className="notif-popover__title-row">
              <h3 className="notif-popover__title">
                {t('notifications.title', { defaultValue: 'Notifications' })}
              </h3>
              {unreadCount > 0 && (
                <span className="notif-popover__count">{unreadCount}</span>
              )}
            </div>

            <div className="notif-popover__header-actions">
              {unreadCount > 0 && (
                <button
                  type="button"
                  className="notif-popover__mark-all"
                  onClick={handleMarkAllRead}
                >
                  {t('notifications.mark_all_read', { defaultValue: 'Mark all read' })}
                </button>
              )}
            </div>
          </div>

          <div className="notif-popover__tabs">
            <button
              type="button"
              className={`notif-tab ${filter === 'all' ? 'notif-tab--active' : ''}`}
              onClick={() => setFilter('all')}
            >
              {t('notifications.tab_all', { defaultValue: 'All' })}
            </button>
            <button
              type="button"
              className={`notif-tab ${filter === 'unread' ? 'notif-tab--active' : ''}`}
              onClick={() => setFilter('unread')}
            >
              {t('notifications.tab_unread', { defaultValue: 'Unread' })}
              {unreadCount > 0 ? ` (${unreadCount})` : ''}
            </button>
          </div>

          <div className="notif-popover__body">
            {loading ? (
              <div className="notif-empty">
                <p className="notif-empty__text">{t('notifications.loading', { defaultValue: 'Loading...' })}</p>
              </div>
            ) : displayedNotifications.length === 0 ? (
              <div className="notif-empty">
                <div className="notif-empty__icon" aria-hidden="true">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                </div>
                <p className="notif-empty__title">
                  {filter === 'unread'
                    ? t('notifications.empty_unread_title', { defaultValue: 'All caught up!' })
                    : t('notifications.empty_title', { defaultValue: 'No notifications yet' })}
                </p>
                <p className="notif-empty__text">
                  {filter === 'unread'
                    ? t('notifications.empty_unread_desc', { defaultValue: 'You have read all your notifications.' })
                    : t('notifications.empty_desc', {
                        defaultValue: 'Updates about your applications and job alerts will appear here.',
                      })}
                </p>
                {import.meta.env.DEV && (
                  <>
                    <button
                      type="button"
                      className="notif-dev-btn"
                      onClick={handleAddTestNotification}
                    >
                      + {t('notifications.add_test', { defaultValue: 'Test notification (DEV)' })}
                    </button>
                    {errorMsg && (
                      <p style={{ color: '#dc2626', fontSize: '12px', marginTop: '8px', wordBreak: 'break-word' }}>
                        {errorMsg}
                      </p>
                    )}
                  </>
                )}
              </div>
            ) : (
              <ul className="notif-list">
                {displayedNotifications.map((item) => (
                  <li key={item.id}>
                    <div
                      role="button"
                      tabIndex={0}
                      className={`notif-item ${!item.is_read ? 'notif-item--unread' : ''}`}
                      onClick={() => handleMarkAsRead(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          handleMarkAsRead(item)
                        }
                      }}
                    >
                      <NotificationTypeIcon type={item.type} link={item.link} />
                      <div className="notif-item__content">
                        <div className="notif-item__top">
                          <span className="notif-item__title">{item.title}</span>
                          <span className="notif-item__time">
                            {formatRelativeTime(item.created_at, lang)}
                          </span>
                        </div>
                        {item.message && (
                          <p className="notif-item__message">{item.message}</p>
                        )}
                      </div>
                      {!item.is_read && <span className="notif-item__dot" aria-label="Unread" />}
                      <button
                        type="button"
                        className="notif-item__delete"
                        onClick={(e) => handleDeleteNotification(e, item.id)}
                        aria-label={t('notifications.delete', { defaultValue: 'Delete notification' })}
                        title={t('notifications.delete', { defaultValue: 'Delete' })}
                      >
                        ×
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="notif-popover__footer">
            <button
              type="button"
              className="notif-popover__footer-link"
              onClick={() => {
                setOpen(false)
                navigate(profile?.role === 'angajator' ? '/employer/applications' : '/alerts')
              }}
            >
              {profile?.role === 'angajator'
                ? t('notifications.view_applications', { defaultValue: 'View applicant activity →' })
                : t('notifications.manage_alerts', { defaultValue: 'Manage job alerts →' })}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
