import { useEffect, useState, useCallback, lazy, Suspense } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { ROLES } from '../lib/constants'

const CandidateDashboardView = lazy(() => import('../components/dashboard/CandidateDashboardView'))
const EmployerDashboardView = lazy(() => import('../components/dashboard/EmployerDashboardView'))
const AdminDashboardView = lazy(() => import('../components/dashboard/AdminDashboardView'))

export default function DashboardPage() {
  const { t } = useTranslation()
  const { user, profile, profileError, loading, signOut } = useAuth()
  const navigate = useNavigate()

  const [companies, setCompanies] = useState([])
  const [companiesLoading, setCompaniesLoading] = useState(false)
  const [companiesError, setCompaniesError] = useState(false)
  const [retryKey, setRetryKey] = useState(0)

  const fetchCompanies = useCallback(async (signal) => {
    if (!profile?.id) return
    setCompaniesLoading(true)
    setCompaniesError(false)

    try {
      const { data, error } = await supabase
        .from('company_members')
        .select('role, companies (id, name, cui, status, website, domain, is_domain_verified)')
        .eq('user_id', profile.id)
        .abortSignal(signal)

      if (error) throw error

      const list = (data || [])
        .map((m) => (m.companies ? { ...m.companies, memberRole: m.role } : null))
        .filter(Boolean)

      if (!signal.aborted) {
        setCompanies(list)
      }
    } catch {
      if (!signal.aborted) {
        setCompaniesError(true)
      }
    } finally {
      if (!signal.aborted) {
        setCompaniesLoading(false)
      }
    }
  }, [profile?.id])

  useEffect(() => {
    if (loading || profile?.role !== ROLES.employer) return
    const controller = new AbortController()
    fetchCompanies(controller.signal)
    return () => controller.abort()
  }, [loading, profile?.role, fetchCompanies, retryKey])

  async function handleSignOut() {
    await signOut()
    navigate('/')
  }

  if (loading) {
    return (
      <div className="dash-layout">
        <div className="page-loader" role="status" aria-label={t('common.loading', 'Se încarcă...')}>
          <div className="page-loader__spinner" />
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (profileError || !profile) {
    return (
      <div className="dash-layout">
        <div className="dash-state dash-state--centered" role="alert">
          <h2>
            {profileError
              ? t('dashboard.profile_load_failed_title', 'Nu am putut încărca profilul')
              : t('dashboard.profile_missing_title', 'Profilul nu a fost găsit')}
          </h2>
          <p>
            {profileError
              ? t('dashboard.profile_load_failed', 'A apărut o eroare de conexiune la preluarea datelor. Încearcă din nou.')
              : t('dashboard.profile_missing_desc', 'Contul tău există, dar profilul asociat din baza de date lipsește.')}
          </p>
          <div className="dash-state__actions">
            {profileError && (
              <button type="button" onClick={() => window.location.reload()} className="dash-state__button">
                {t('common.retry', 'Reîncearcă')}
              </button>
            )}
            <button type="button" onClick={handleSignOut} className="dash-state__button">
              {t('nav.sign_out', 'Deconectare')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  const renderDashboardByRole = () => {
    switch (profile.role) {
      case ROLES.candidate:
        return <CandidateDashboardView />
      case ROLES.employer:
        return (
          <EmployerDashboardView
            companies={companies}
            loading={companiesLoading}
            error={companiesError ? t('dashboard.companies_load_error', 'Nu am putut încărca firmele asociate.') : null}
            onRetry={() => setRetryKey((k) => k + 1)}
          />
        )
      case ROLES.admin:
        return <AdminDashboardView />
      default:
        return (
          <div className="dash-state dash-state--centered">
            <h2>{t('dashboard.unknown_role_title', 'Rol neconfigurat')}</h2>
            <p>{t('dashboard.unknown_role_desc', 'Contul tău nu are un rol valid asociat.')}</p>
            <button type="button" onClick={handleSignOut} className="dash-state__button">
              {t('nav.sign_out', 'Deconectare')}
            </button>
          </div>
        )
    }
  }

  return (
    <div className="dash-layout dash-layout--workspace">
      <main className="dash-main dash-main--workspace">
        <Suspense
          fallback={
            <div className="page-loader" role="status" aria-label={t('common.loading', 'Se încarcă...')}>
              <div className="page-loader__spinner" />
            </div>
          }
        >
          {renderDashboardByRole()}
        </Suspense>
      </main>
    </div>
  )
}
