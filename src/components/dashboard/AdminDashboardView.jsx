import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../lib/AuthProvider'
import { supabase } from '../../lib/supabaseClient'
import StatusBadge from '../StatusBadge'

export default function AdminDashboardView() {
  const { t, i18n } = useTranslation()
  const { profile } = useAuth()
  const [stats, setStats] = useState({
    totalCompanies: 0,
    pendingCompanies: 0,
    totalJobs: 0,
    totalUsers: 0,
  })
  const [recentCompanies, setRecentCompanies] = useState([])
  const [statsLoading, setStatsLoading] = useState(true)

  useEffect(() => {
    fetchAdminStats()
  }, [])

  async function fetchAdminStats() {
    setStatsLoading(true)
    try {
      const [companiesRes, pendingRes, jobsRes, usersRes, recentRes] = await Promise.all([
        supabase.from('companies').select('id', { count: 'exact', head: true }),
        supabase.from('companies').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('jobs').select('id', { count: 'exact', head: true }).eq('status', 'activ'),
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('companies')
          .select('id, name, cui, status, created_at, profiles!owner_id(first_name, last_name)')
          .order('created_at', { ascending: false })
          .limit(5),
      ])

      setStats({
        totalCompanies: companiesRes.count || 0,
        pendingCompanies: pendingRes.count || 0,
        totalJobs: jobsRes.count || 0,
        totalUsers: usersRes.count || 0,
      })
      setRecentCompanies(recentRes.data || [])
    } catch (err) {
      console.error('Eroare la încărcarea statisticilor:', err.message)
    } finally {
      setStatsLoading(false)
    }
  }

  const locale = i18n.resolvedLanguage?.startsWith('en') ? 'en-US' : 'ro-RO'

  function formatDate(dateStr) {
    if (!dateStr) return ''
    return new Date(dateStr).toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const today = new Date().toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="admin-dash">
      <div className="admin-dash__greeting">
        <h1 className="admin-dash__greeting-title">
          {t('dashboard.admin.welcome', { name: profile?.first_name || 'Admin' })}
        </h1>
        <p className="admin-dash__greeting-sub">
          {t('dashboard.admin.today_is')} {today.charAt(0).toUpperCase() + today.slice(1)}
        </p>
      </div>

      <div className="admin-dash__stats">
        <div className="admin-dash__stat admin-dash__stat--accent">
          <div className="admin-dash__stat-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#34D399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          </div>
          <div className="admin-dash__stat-value">{statsLoading ? '...' : stats.totalCompanies}</div>
          <div className="admin-dash__stat-label">{t('dashboard.total_companies')}</div>
        </div>

        <div className="admin-dash__stat admin-dash__stat--warn">
          <div className="admin-dash__stat-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <div className="admin-dash__stat-value">{statsLoading ? '...' : stats.pendingCompanies}</div>
          <div className="admin-dash__stat-label">{t('dashboard.pending_companies')}</div>
        </div>

        <div className="admin-dash__stat admin-dash__stat--info">
          <div className="admin-dash__stat-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
          </div>
          <div className="admin-dash__stat-value">{statsLoading ? '...' : stats.totalJobs}</div>
          <div className="admin-dash__stat-label">{t('dashboard.active_jobs')}</div>
        </div>

        <div className="admin-dash__stat admin-dash__stat--purple">
          <div className="admin-dash__stat-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </div>
          <div className="admin-dash__stat-value">{statsLoading ? '...' : stats.totalUsers}</div>
          <div className="admin-dash__stat-label">{t('dashboard.total_users')}</div>
        </div>
      </div>

      <div className="admin-dash__actions">
        <Link to="/admin/verifications" className="admin-dash__action admin-dash__action--verify">
          <div className="admin-dash__action-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 12l2 2 4-4"/><path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9c1.5 0 2.91.37 4.15 1.02"/></svg>
          </div>
          <div className="admin-dash__action-content">
            <h3 className="admin-dash__action-title">{t('dashboard.admin.verifications')}</h3>
            <p className="admin-dash__action-desc">{t('dashboard.admin.verify_desc')}</p>
          </div>
          {stats.pendingCompanies > 0 && (
            <span className="admin-dash__action-badge">{t('dashboard.admin.new_items', { count: stats.pendingCompanies })}</span>
          )}
          <span className="admin-dash__action-arrow">&rarr;</span>
        </Link>

        <Link to="/admin/jobs" className="admin-dash__action admin-dash__action--jobs">
          <div className="admin-dash__action-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
          </div>
          <div className="admin-dash__action-content">
            <h3 className="admin-dash__action-title">{t('dashboard.admin.jobs')}</h3>
            <p className="admin-dash__action-desc">{t('dashboard.admin.jobs_desc')}</p>
          </div>
          <span className="admin-dash__action-arrow">&rarr;</span>
        </Link>
      </div>

      <div className="admin-dash__recent">
        <div className="admin-dash__recent-header">
          <h3 className="admin-dash__recent-title">{t('dashboard.admin.recent_activity')}</h3>
          <Link to="/admin/verifications" className="admin-dash__recent-link">
            {t('dashboard.admin.view_all')}
          </Link>
        </div>

        {recentCompanies.length === 0 ? (
          <div className="admin-dash__recent-empty">{t('dashboard.admin.no_companies')}</div>
        ) : (
          <ul className="admin-dash__recent-list">
            {recentCompanies.map((c) => (
              <li key={c.id} className="admin-dash__recent-item">
                <div className="admin-dash__recent-item-info">
                  <span className="admin-dash__recent-item-name">{c.name}</span>
                  <span className="admin-dash__recent-item-meta">
                    CUI: {c.cui} — {c.profiles?.first_name} {c.profiles?.last_name} — {formatDate(c.created_at)}
                  </span>
                </div>
                <StatusBadge status={c.status} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
