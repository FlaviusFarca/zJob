import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import CandidateDashboardView from '../components/dashboard/CandidateDashboardView'
import EmployerDashboardView from '../components/dashboard/EmployerDashboardView'
import AdminDashboardView from '../components/dashboard/AdminDashboardView'

export default function DashboardPage() {
  const { t } = useTranslation()
  const { user, profile, profileError, loading, signOut } = useAuth()
  const navigate = useNavigate()

  const [companies, setCompanies] = useState([])
  const [companiesLoading, setCompaniesLoading] = useState(false)

  useEffect(() => {
    if (loading || !profile || profile.role !== 'angajator') return
    fetchCompanies()
  }, [loading, profile?.id, profile?.role])

  async function fetchCompanies() {
    setCompaniesLoading(true)
    try {
      const { data, error } = await supabase
        .from('company_members')
        .select('role, companies (*)')
        .eq('user_id', profile.id)

      if (error) throw error
      const list = (data || [])
        .map((m) => (m.companies ? { ...m.companies, memberRole: m.role } : null))
        .filter(Boolean)
      setCompanies(list)
    } catch (err) {
      console.error('Eroare la încărcarea firmelor:', err.message)
    } finally {
      setCompaniesLoading(false)
    }
  }

  async function handleSignOut() {
    await signOut()
    navigate('/')
  }

  if (loading) {
    return (
      <div className="dash-layout">
        <div className="page-loader">
          <div className="page-loader__spinner" />
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="dash-layout">
        <div className="dash-loading">{t('dashboard.not_authenticated', 'Nu ești autentificat.')}</div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="dash-layout">
        <div className="dash-state dash-state--centered">
          <h2>{t('dashboard.profile_missing_title', 'Eroare: Profilul nu a fost găsit')}</h2>
          <p>{t('dashboard.profile_missing_desc', 'Contul tău există, dar profilul asociat din baza de date lipsește.')}</p>
          {profileError && (
            <div className="dash-state__error" role="alert">
              <strong>Eroare Supabase:</strong> {profileError}
            </div>
          )}
          <button type="button" onClick={handleSignOut} className="dash-state__button">
            {t('nav.sign_out', 'Deconectare')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="dash-layout dash-layout--workspace">
      <main className="dash-main dash-main--workspace">
        {profile.role === 'candidat' && <CandidateDashboardView />}
        {profile.role === 'angajator' && (
          <EmployerDashboardView companies={companies} loading={companiesLoading} />
        )}
        {profile.role === 'admin' && <AdminDashboardView />}
      </main>
    </div>
  )
}
