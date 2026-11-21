import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider } from './lib/AuthProvider'
import ProtectedRoute from './components/ProtectedRoute'
import Navbar from './components/Navbar'
import CookieConsent from './components/CookieConsent'
import { readCachedJobCount, readSavedJobFilters } from './lib/jobBoardCache'

/* ── Lazy-loaded pages (code-split per route) ── */
const AuthPage = lazy(() => import('./pages/AuthPage'))
const HomePage = lazy(() => import('./pages/HomePage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const AddCompanyPage = lazy(() => import('./pages/AddCompanyPage'))
const CompaniesPage = lazy(() => import('./pages/CompaniesPage'))
const CompanyStatusPage = lazy(() => import('./pages/CompanyStatusPage'))
const AdminVerificationsPage = lazy(() => import('./pages/AdminVerificationsPage'))
const AdminVerificationDetailPage = lazy(() => import('./pages/AdminVerificationDetailPage'))
const JobBoardPage = lazy(() => import('./pages/JobBoardPage'))
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'))
const JobDetailPage = lazy(() => import('./pages/JobDetailPage'))
const EmployerJobsPage = lazy(() => import('./pages/EmployerJobsPage'))
const CreateJobPage = lazy(() => import('./pages/CreateJobPage'))
const EmployerApplicationsPage = lazy(() => import('./pages/EmployerApplicationsPage'))
const AdminJobsPage = lazy(() => import('./pages/AdminJobsPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const CandidateApplicationsPage = lazy(() => import('./pages/CandidateApplicationsPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const JobAlertsPage = lazy(() => import('./pages/JobAlertsPage'))
const SavedJobsPage = lazy(() => import('./pages/SavedJobsPage'))
const PublicProfilePage = lazy(() => import('./pages/PublicProfilePage'))
const CandidatePublicProfilePage = lazy(() => import('./pages/CandidatePublicProfilePage'))
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'))
const CookiePolicyPage = lazy(() => import('./pages/CookiePolicyPage'))
const TermsPage = lazy(() => import('./pages/TermsPage'))
const CompanyPublicPage = lazy(() => import('./pages/CompanyPublicPage'))
const EditJobPage = lazy(() => import('./pages/EditJobPage'))

function PageLoader() {
  return (
    <div className="page-loader">
      <div className="page-loader__spinner" />
    </div>
  )
}

function JobBoardLoader() {
  const location = useLocation()
  const savedFilters = readSavedJobFilters()
  const querySearch = new URLSearchParams(location.search)
  const filters = querySearch.has('search') ? { ...savedFilters, search: querySearch.get('search') || '' } : savedFilters
  const cachedCount = readCachedJobCount(filters)
  const skeletonCount = Math.min(cachedCount ?? 20, 20)

  return (
    <div className="dash-layout jb-layout jb-layout--loading" aria-busy="true" aria-label="Se încarcă lista de joburi">
      <div className="jb-mobile-toolbar jb-loading-toolbar" aria-hidden="true">
        <span className="jb-loading-toolbar__search" />
        <span className="jb-loading-toolbar__button" />
      </div>
      <aside className="jb-sidebar jb-sidebar--loading" aria-hidden="true" />
      <main className="jb-main">
        <div className="jb-loading-title" aria-hidden="true" />
        <div className="jb-loading-subtitle" aria-hidden="true" />
        <div className="jb-grid jb-grid--loading" aria-hidden="true">
          {Array.from({ length: skeletonCount }, (_, index) => (
            <div className="jb-card-skeleton" key={index}>
              <span className="jb-card-skeleton__title" />
              <span className="jb-card-skeleton__company" />
              <span className="jb-card-skeleton__meta" />
              <span className="jb-card-skeleton__description" />
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}

export default function App() {
  const location = useLocation()
  const pageFallback = location.pathname === '/job-board' ? <JobBoardLoader /> : <PageLoader />

  return (
    <AuthProvider>
      <Navbar />
      <Suspense fallback={pageFallback}>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/p/:username" element={<PublicProfilePage />} />
          <Route path="/candidates/:id" element={<CandidatePublicProfilePage />} />
          <Route path="/confidentialitate" element={<PrivacyPolicyPage />} />
          <Route path="/cookie-uri" element={<CookiePolicyPage />} />
          <Route path="/termeni" element={<TermsPage />} />

          {/* Job Board Routes */}
          <Route path="/job-board" element={<JobBoardPage />} />
          <Route path="/job-board/:id" element={<JobDetailPage />} />
          <Route path="/jobs/:id" element={<JobDetailPage />} />

          {/* Company Public Page */}
          <Route path="/companies/:id" element={<CompanyPublicPage />} />

          {/* Dashboard Routes (Angajator / Candidat) */}
          <Route 
            path="/dashboard" 
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/profile" 
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/dashboard/settings" 
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/alerts" 
            element={
              <ProtectedRoute requiredRole="candidat">
                <JobAlertsPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/saved-jobs" 
            element={
              <ProtectedRoute requiredRole="candidat">
                <SavedJobsPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/applications" 
            element={
              <ProtectedRoute requiredRole="candidat">
                <CandidateApplicationsPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/dashboard/company/new" 
            element={
              <ProtectedRoute requiredRole="angajator">
                <AddCompanyPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/dashboard/companies" 
            element={
              <ProtectedRoute requiredRole="angajator">
                <CompaniesPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/dashboard/company/:id" 
            element={
              <ProtectedRoute>
                <CompanyStatusPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/jobs" 
            element={
              <ProtectedRoute requiredRole="angajator">
                <EmployerJobsPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/new" 
            element={
              <ProtectedRoute requiredRole="angajator">
                <CreateJobPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/dashboard/jobs/new" 
            element={
              <ProtectedRoute requiredRole="angajator">
                <CreateJobPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/dashboard/jobs/:jobId/applications" 
            element={
              <ProtectedRoute requiredRole="angajator">
                <EmployerApplicationsPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/dashboard/jobs/:id/edit" 
            element={
              <ProtectedRoute requiredRole="angajator">
                <EditJobPage />
              </ProtectedRoute>
            } 
          />

          {/* Admin Routes */}
          <Route 
            path="/admin/verifications" 
            element={
              <ProtectedRoute requiredRole="admin">
                <AdminVerificationsPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/admin/verifications/:id" 
            element={
              <ProtectedRoute requiredRole="admin">
                <AdminVerificationDetailPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/admin/jobs" 
            element={
              <ProtectedRoute requiredRole="admin">
                <AdminJobsPage />
              </ProtectedRoute>
            } 
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <CookieConsent />
      </Suspense>
    </AuthProvider>
  )
}
