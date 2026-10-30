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
  const [upcomingInterviews, setUpcomingInterviews] = useState([])

  useEffect(() => {
    if (loading || !profile) return

    if (profile.role === 'angajator') {
      fetchCompanies()
    } else if (profile.role === 'admin') {
      fetchPendingCount()
    }
    
    if (profile.role === 'candidat' || profile.role === 'angajator') {
      fetchUpcomingInterviews()
    }
  }, [loading, profile])

  async function fetchUpcomingInterviews() {
    try {
      const { data, error } = await supabase
        .from('interviews')
        .select('*, applications(jobs(title, companies(name))), employer:profiles!employer_id(first_name, last_name), candidate:profiles!candidate_id(first_name, last_name)')
        .eq('status', 'acceptat')
        .gte('scheduled_at', new Date().toISOString())
        .order('scheduled_at', { ascending: true })

      if (!error && data) {
        setUpcomingInterviews(data)
      }
    } catch (err) {
      console.error('Eroare la preluarea interviurilor:', err.message)
    }
  }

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
        {profile.role === 'angajator' && upcomingInterviews.length > 0 && (
          <section className="workspace-interviews">
            <h2 className="workspace-section-title">
              Următoarele interviuri <span>{upcomingInterviews.length}</span>
            </h2>
            <div style={{ display: 'grid', gap: '12px' }}>
              {upcomingInterviews.map(int => (
                <div key={int.id} className="workspace-interview-row">
                  <div>
                    <strong style={{ display: 'block', fontSize: '15px', color: '#0f172a' }}>
                      {new Date(int.scheduled_at).toLocaleString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
                    </strong>
                    <div style={{ fontSize: '13px', color: '#475569', marginTop: '4px' }}>
                      {profile.role === 'candidat' ? `Interviu cu Angajatorul (${int.employer?.first_name} ${int.employer?.last_name})` : `Interviu cu Candidatul (${int.candidate?.first_name} ${int.candidate?.last_name})`}
                      {' • '} <strong>{int.applications?.jobs?.title}</strong>
                    </div>
                  </div>
                  {int.meeting_link && (
                    <a href={int.meeting_link} target="_blank" rel="noopener noreferrer" className="workspace-meeting-link">
                      Deschide întâlnirea
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {profile.role === 'candidat' && <CandidateDashboardView interviews={upcomingInterviews} />}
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
      <div className="dash-loading">Se încarcă firmele tale...</div>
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
        <h1 className="admin-dash__greeting-title">Spațiul companiei</h1>
        <p className="admin-dash__greeting-sub">Gestionează anunțurile și profilurile companiilor tale.</p>
      </div>
      <div className="workspace-shortcuts">
        <Link to="/dashboard/jobs" className="workspace-shortcut">
          <span className="workspace-shortcut__eyebrow">GESTIONEAZĂ</span>
          <h3>Anunțurile tale</h3>
          <p>Vezi postările și candidaturile primite.</p>
          <span className="workspace-shortcut__arrow">Deschide anunțurile <span aria-hidden="true">→</span></span>
        </Link>
        <Link to="/dashboard/jobs/new" className="workspace-shortcut workspace-shortcut--primary">
          <span className="workspace-shortcut__eyebrow">ANGAJARE</span>
          <h3>Postează un job</h3>
          <p>Publică un rol nou și ajungi la candidați.</p>
          <span className="workspace-shortcut__arrow">Creează anunțul <span aria-hidden="true">→</span></span>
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
          Bun venit, {profile?.first_name || 'Admin'}
        </h1>
        <p className="admin-dash__greeting-sub">
          {today.charAt(0).toUpperCase() + today.slice(1)}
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
          <div className="admin-dash__stat-label">Total Firme</div>
        </div>

        <div className="admin-dash__stat admin-dash__stat--warn">
          <div className="admin-dash__stat-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <div className="admin-dash__stat-value">
            {statsLoading ? '...' : pendingCount}
          </div>
          <div className="admin-dash__stat-label">In asteptare</div>
        </div>

        <div className="admin-dash__stat admin-dash__stat--info">
          <div className="admin-dash__stat-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
          </div>
          <div className="admin-dash__stat-value">
            {statsLoading ? '...' : stats.totalJobs}
          </div>
          <div className="admin-dash__stat-label">Joburi Active</div>
        </div>

        <div className="admin-dash__stat admin-dash__stat--purple">
          <div className="admin-dash__stat-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </div>
          <div className="admin-dash__stat-value">
            {statsLoading ? '...' : stats.totalUsers}
          </div>
          <div className="admin-dash__stat-label">Utilizatori</div>
        </div>
      </div>

      {/* Action Cards */}
      <div className="admin-dash__actions">
        <Link to="/admin/verifications" className="admin-dash__action admin-dash__action--verify">
          <div className="admin-dash__action-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 12l2 2 4-4"/><path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9c1.5 0 2.91.37 4.15 1.02"/></svg>
          </div>
          <div className="admin-dash__action-content">
            <h3 className="admin-dash__action-title">Verificari Firme</h3>
            <p className="admin-dash__action-desc">Aproba sau respinge cererile de inregistrare</p>
          </div>
          {pendingCount > 0 && (
            <span className="admin-dash__action-badge">{pendingCount} noi</span>
          )}
          <span className="admin-dash__action-arrow">&rarr;</span>
        </Link>

        <Link to="/admin/jobs" className="admin-dash__action admin-dash__action--jobs">
          <div className="admin-dash__action-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
          </div>
          <div className="admin-dash__action-content">
            <h3 className="admin-dash__action-title">Gestiune Joburi</h3>
            <p className="admin-dash__action-desc">Monitorizare si moderare anunturi</p>
          </div>
          <span className="admin-dash__action-arrow">&rarr;</span>
        </Link>
      </div>

      {/* Recent Activity */}
      <div className="admin-dash__recent">
        <div className="admin-dash__recent-header">
          <h3 className="admin-dash__recent-title">Activitate recenta</h3>
          <Link to="/admin/verifications" className="admin-dash__recent-link">
            Vezi toate &rarr;
          </Link>
        </div>

        {recentCompanies.length === 0 ? (
          <div className="admin-dash__recent-empty">
            Nicio firma inregistrata inca.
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
