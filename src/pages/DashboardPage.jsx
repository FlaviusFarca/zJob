import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import StatusBadge from '../components/StatusBadge'
import { useTranslation } from 'react-i18next'
import CandidateDashboardView from '../components/dashboard/CandidateDashboardView'

export default function DashboardPage() {
  const { user, profile, profileError, loading, signOut } = useAuth()
  const navigate = useNavigate()

  /* ---------- angajator state ---------- */
  const [companies, setCompanies] = useState([])
  const [companiesLoading, setCompaniesLoading] = useState(false)

  /* ---------- admin state ---------- */
  const [pendingCount, setPendingCount] = useState(0)

  /* ---------- common state ---------- */

  useEffect(() => {
    if (loading || !profile) return

    if (profile.role === 'angajator') {
      fetchCompanies()
    } else if (profile.role === 'admin') {
      fetchPendingCount()
    }
  }, [loading, profile])

  async function fetchCompanies() {
    setCompaniesLoading(true)
    try {
      const { data, error } = await supabase
        .from('companies')
        .select('*')
        .eq('owner_id', profile.id)

      if (error) throw error
      setCompanies(data || [])
    } catch (err) {
      console.error('Eroare la încărcarea firmelor:', err.message)
    } finally {
      setCompaniesLoading(false)
    }
  }

  async function fetchPendingCount() {
    try {
      const { count, error } = await supabase
        .from('companies')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending')

      if (error) throw error
      setPendingCount(count || 0)
    } catch (err) {
      console.error('Eroare la numărarea cererilor:', err.message)
    }
  }

  async function handleSignOut() {
    await signOut()
    navigate('/')
  }

  /* ---------- role labels ---------- */
  const roleLabels = {
    candidat: 'Candidat',
    angajator: 'Angajator',
    admin: 'Administrator',
  }

  if (loading) {
    return (
      <div className="dash-layout">
        <div className="dash-loading">Se încarcă...</div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="dash-layout">
        <div className="dash-loading">Nu ești autentificat (user lipsă).</div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="dash-layout" style={{ padding: '40px', textAlign: 'center' }}>
        <h2>Eroare: Profilul nu a fost găsit</h2>
        <p>Contul tău există, dar profilul asociat din baza de date lipsește.</p>
        {profileError && (
          <div style={{ margin: '16px auto', maxWidth: '400px', padding: '12px', background: '#fee2e2', border: '1px solid #ef4444', color: '#b91c1c', borderRadius: '8px' }}>
            <strong>Eroare Supabase:</strong> {profileError}
          </div>
        )}
        <button 
          onClick={handleSignOut} 
          style={{ padding: '8px 16px', background: 'var(--c-accent)', border: 'none', borderRadius: '4px', cursor: 'pointer', marginTop: '16px' }}
        >
          Deconectare
        </button>
      </div>
    )
  }

  return (
    <div className="dash-layout dash-layout--workspace">
      {/* ---- Main content ---- */}
      <main className="dash-main dash-main--workspace">
        {/* Secțiunea de Interviuri Programate (Vizibilă pentru candidați și angajatori) */}
        {profile.role === 'candidat' && <CandidateDashboardView />}
        {profile.role === 'angajator' && (
          <AngajatorView
            companies={companies}
            loading={companiesLoading}
          />
        )}
        {profile.role === 'admin' && (
          <AdminView pendingCount={pendingCount} />
        )}
      </main>
    </div>
  )
}

/* ============================================================
   Angajator View
   ============================================================ */
function AngajatorView({ companies, loading }) {
  const { t } = useTranslation()
  if (loading) {
    return (
      <div className="dash-loading">{t('dashboard.loading_companies')}</div>
    )
  }

  /* No companies yet */
  if (companies.length === 0) {
    return (
      <section className="dash-cta">
        <div className="dash-cta__icon"></div>
        <h2 className="dash-cta__title">{t('dashboard.add_company')}</h2>
        <p className="dash-cta__text">
          {t('dashboard.employer_welcome')}
        </p>
        <Link to="/dashboard/company/new" className="dash-cta__btn">
          {t('dashboard.add_company')}
        </Link>
      </section>
    )
  }

  /* Has companies */
  return (
    <div className="admin-dash workspace-employer">
      <div className="admin-dash__greeting">
        <h1 className="admin-dash__greeting-title">{t('dashboard.employer.company_space')}</h1>
        <p className="admin-dash__greeting-sub">{t('dashboard.employer.manage_desc')}</p>
      </div>
      <div className="workspace-shortcuts">
        <Link to="/dashboard/jobs" className="workspace-shortcut">
          <span className="workspace-shortcut__eyebrow">{t('dashboard.employer.manage_eyebrow')}</span>
          <h3>{t('dashboard.employer.your_jobs')}</h3>
          <p>{t('dashboard.employer.manage_desc_short')}</p>
          <span className="workspace-shortcut__arrow">{t('dashboard.employer.open_jobs')} <span aria-hidden="true">→</span></span>
        </Link>
        <Link to="/dashboard/jobs/new" className="workspace-shortcut workspace-shortcut--primary">
          <span className="workspace-shortcut__eyebrow">{t('dashboard.employer.hiring_eyebrow')}</span>
          <h3>{t('dashboard.employer.post_job')}</h3>
          <p>{t('dashboard.employer.post_desc')}</p>
          <span className="workspace-shortcut__arrow">{t('dashboard.employer.create_job')} <span aria-hidden="true">→</span></span>
        </Link>
      </div>

      <section className="dash-section-header">
        <h2 className="dash-section-header__title">{t('dashboard.my_companies')}</h2>
        <Link to="/dashboard/company/new" className="dash-section-header__btn">
          + {t('dashboard.add_company')}
        </Link>
      </section>

      <div className="dash-company-grid">
        {companies.map((company) => (
          <Link
            key={company.id}
            to={`/dashboard/company/${company.id}`}
            className="dash-company-card"
          >
            <h3 className="dash-company-card__name">{company.name}</h3>
            <p className="dash-company-card__cui">CUI: {company.cui}</p>
            <div className="dash-company-card__status">
              <StatusBadge status={company.status} />
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

/* ============================================================
   Admin View
   ============================================================ */
function AdminView({ pendingCount }) {
  const { profile } = useAuth()
  const [stats, setStats] = useState({
    totalCompanies: 0,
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
      const [companiesRes, jobsRes, usersRes, recentRes] = await Promise.all([
        supabase.from('companies').select('id', { count: 'exact', head: true }),
        supabase.from('jobs').select('id', { count: 'exact', head: true }).eq('status', 'activ'),
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('companies')
          .select('id, name, cui, status, created_at, profiles!owner_id(first_name, last_name)')
          .order('created_at', { ascending: false })
          .limit(5),
      ])

      setStats({
        totalCompanies: companiesRes.count || 0,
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

  function formatDate(dateStr) {
    if (!dateStr) return ''
    return new Date(dateStr).toLocaleDateString('ro-RO', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const today = new Date().toLocaleDateString('ro-RO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="admin-dash">
      {/* Greeting */}
      <div className="admin-dash__greeting">
        <h1 className="admin-dash__greeting-title">
          {t('dashboard.admin.welcome', { name: profile?.first_name || 'Admin' })}
        </h1>
        <p className="admin-dash__greeting-sub">
          {t('dashboard.admin.today_is')} {today.charAt(0).toUpperCase() + today.slice(1)}
        </p>
      </div>

      {/* Stat Cards */}
      <div className="admin-dash__stats">
        <div className="admin-dash__stat admin-dash__stat--accent">
          <div className="admin-dash__stat-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#34D399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          </div>
          <div className="admin-dash__stat-value">
            {statsLoading ? '...' : stats.totalCompanies}
          </div>
          <div className="admin-dash__stat-label">{t('dashboard.total_companies')}</div>
        </div>

        <div className="admin-dash__stat admin-dash__stat--warn">
          <div className="admin-dash__stat-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <div className="admin-dash__stat-value">
            {statsLoading ? '...' : pendingCount}
          </div>
          <div className="admin-dash__stat-label">{t('dashboard.pending_companies')}</div>
        </div>

        <div className="admin-dash__stat admin-dash__stat--info">
          <div className="admin-dash__stat-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
          </div>
          <div className="admin-dash__stat-value">
            {statsLoading ? '...' : stats.totalJobs}
          </div>
          <div className="admin-dash__stat-label">{t('dashboard.active_jobs')}</div>
        </div>

        <div className="admin-dash__stat admin-dash__stat--purple">
          <div className="admin-dash__stat-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </div>
          <div className="admin-dash__stat-value">
            {statsLoading ? '...' : stats.totalUsers}
          </div>
          <div className="admin-dash__stat-label">{t('dashboard.total_users')}</div>
        </div>
      </div>

      {/* Action Cards */}
      <div className="admin-dash__actions">
        <Link to="/admin/verifications" className="admin-dash__action admin-dash__action--verify">
          <div className="admin-dash__action-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 12l2 2 4-4"/><path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9c1.5 0 2.91.37 4.15 1.02"/></svg>
          </div>
          <div className="admin-dash__action-content">
            <h3 className="admin-dash__action-title">{t('dashboard.admin.verifications')}</h3>
            <p className="admin-dash__action-desc">{t('dashboard.admin.verify_desc')}</p>
          </div>
          {pendingCount > 0 && (
            <span className="admin-dash__action-badge">{t('dashboard.admin.new_items', { count: pendingCount })}</span>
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

      {/* Recent Activity */}
      <div className="admin-dash__recent">
        <div className="admin-dash__recent-header">
          <h3 className="admin-dash__recent-title">{t('dashboard.admin.recent_activity')}</h3>
          <Link to="/admin/verifications" className="admin-dash__recent-link">
            {t('dashboard.admin.view_all')}
          </Link>
        </div>

        {recentCompanies.length === 0 ? (
          <div className="admin-dash__recent-empty">
            {t('dashboard.admin.no_companies')}
          </div>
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
