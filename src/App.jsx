import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './lib/AuthProvider'
import ProtectedRoute from './components/ProtectedRoute'
import Navbar from './components/Navbar'

/* ── Lazy-loaded pages (code-split per route) ── */
const AuthPage = lazy(() => import('./pages/AuthPage'))
const HomePage = lazy(() => import('./pages/HomePage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const AddCompanyPage = lazy(() => import('./pages/AddCompanyPage'))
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

function PageLoader() {
  return (
    <div className="page-loader">
      <div className="page-loader__spinner" />
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Navbar />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/p/:username" element={<PublicProfilePage />} />

          {/* Job Board Routes */}
          <Route path="/jobs" element={<JobBoardPage />} />
          <Route path="/jobs/:id" element={<JobDetailPage />} />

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
            path="/dashboard/company/:id" 
            element={
              <ProtectedRoute>
                <CompanyStatusPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/dashboard/jobs" 
            element={
              <ProtectedRoute requiredRole="angajator">
                <EmployerJobsPage />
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
      </Suspense>
    </AuthProvider>
  )
}
