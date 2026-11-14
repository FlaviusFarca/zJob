import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import FavoriteStar from '../components/FavoriteStar'
import EmpLayout from '../components/emp/EmpLayout'
import EmpCard from '../components/emp/EmpCard'
import EmpEmptyState from '../components/emp/EmpEmptyState'
import EmpLoading from '../components/emp/EmpLoading'
import EmpButton from '../components/emp/EmpButton'
import EmpSectionHeader from '../components/emp/EmpSectionHeader'
import EmpStatCard from '../components/emp/EmpStatCard'
import EmpTable from '../components/emp/EmpTable'
import EmpStatusBadge from '../components/emp/EmpStatusBadge'

const JOB_STATUS_LABELS = {
  activ: 'activ',
  suspendat: 'suspendat',
  inchis: 'inchis',
}

export default function EmployerJobsPage() {
  const { profile } = useAuth()
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()

  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submittingJob, setSubmittingJob] = useState(null)
  const [favoriteJobIds, setFavoriteJobIds] = useState(new Set())

  const toggleFavoriteJob = (jobId) => {
    setFavoriteJobIds((prev) => {
      const next = new Set(prev)
      if (next.has(jobId)) next.delete(jobId)
      else next.add(jobId)
      return next
    })
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString(i18n.resolvedLanguage?.startsWith('en') ? 'en-GB' : 'ro-RO', {
      day: 'numeric', month: 'long', year: 'numeric'
    })
  }

  const workModeLabel = (job) => {
    const lang = i18n.resolvedLanguage?.startsWith('en') ? 'en' : 'ro'
    const labels = {
      ro: { hybrid: 'Hibrid', remote: 'Remote', on_site: 'On-site' },
      en: { hybrid: 'Hybrid', remote: 'Remote', on_site: 'On-site' },
    }
    if (job.work_mode === 'hybrid') return labels[lang].hybrid
    if (job.work_mode === 'remote' || job.is_remote) return labels[lang].remote
    return labels[lang].on_site
  }

  const locationLabel = (job) => {
    const lang = i18n.resolvedLanguage?.startsWith('en') ? 'en' : 'ro'
    const labels = {
      ro: { anywhere: 'Oriunde', location_unspecified: 'Locație nespécificată' },
      en: { anywhere: 'Anywhere', location_unspecified: 'Location unspecified' },
    }
    const parts = [job.city, job.country].filter(Boolean)
    if (parts.length > 0) return parts.join(', ')
    if (job.work_mode === 'remote' || job.is_remote) return labels[lang].anywhere
    return labels[lang].location_unspecified
  }

  useEffect(() => {
    if (!profile) return
    async function fetchJobs() {
      setLoading(true)
      setError('')
      try {
        const { data, error: fetchError } = await supabase
          .from('jobs')
          .select(`
            *,
            companies ( name )
          `)
          .order('created_at', { ascending: false })

        if (fetchError) throw fetchError
        setJobs(data || [])
      } catch (err) {
        setError(err.message || 'Eroare la încărcarea joburilor.')
      } finally {
        setLoading(false)
      }
    }
    fetchJobs()
  }, [profile])

  const activeCount = jobs.filter((j) => j.status === 'activ').length
  const suspendedCount = jobs.filter((j) => j.status === 'suspendat').length
  const closedCount = jobs.filter((j) => j.status === 'inchis').length

  async function handleToggleStatus(job, newStatus) {
    setSubmittingJob(job.id)
    try {
      const { error: updateError } = await supabase
        .from('jobs')
        .update({ status: newStatus })
        .eq('id', job.id)

      if (updateError) throw updateError

      setJobs((prev) =>
        prev.map((j) => (j.id === job.id ? { ...j, status: newStatus } : j))
      )
    } catch (err) {
      setError(err.message || 'Eroare la actualizarea statutului jobului.')
    } finally {
      setSubmittingJob(null)
    }
  }

  async function handleCloseJob(job) {
    const confirmMsg = job.status === 'inchis'
      ? 'Dorești să redeschidi acest anunț?'
      : 'Sigur dorești să închizi acest anunț? Nu va mai fi vizibil pentru candidați.'
    if (!window.confirm(confirmMsg)) return
    await handleToggleStatus(job, job.status === 'inchis' ? 'activ' : 'inchis')
  }

  if (loading) {
    return (
      <EmpLayout title="Joburi" subtitle="Se încarcă...">
        <EmpLoading message="Se încarcă joburile..." full />
      </EmpLayout>
    )
  }

  const columns = [
    { key: 'title', label: t('employerJobs.job_title', 'Titlu job') },
    { key: 'company', label: t('employerJobs.company', 'Companie') },
    { key: 'type', label: t('employerJobs.type', 'Tip') },
    { key: 'posted', label: t('employerJobs.posted_date', 'Postat') },
    { key: 'status', label: t('employerJobs.status', 'Status') },
    { key: 'actions', label: t('employerJobs.actions', 'Acțiuni') },
  ]

  const rows = jobs.map((job) => ({
    id: job.id,
    title: (
      <div className="emp-jobs-row__title">
        <strong>{job.title}</strong>
        <div className="emp-jobs-row__meta">
          {workModeLabel(job)} · {locationLabel(job)}
        </div>
      </div>
    ),
    company: job.companies?.name || '—',
    type: (
      <span className="emp-jobs-row__badge">{job.job_type}</span>
    ),
    posted: formatDate(job.created_at),
    status: (
      <EmpStatusBadge
        status={job.status}
        label={JOB_STATUS_LABELS[job.status] || job.status}
        size="sm"
      />
    ),
    actions: (
      <div className="emp-jobs-row__actions">
        <button
          type="button"
          onClick={() => toggleFavoriteJob(job.id)}
          className="saved-job-card__star-btn"
          aria-label={favoriteJobIds.has(job.id) ? t('jobDetail.remove_saved') : t('jobDetail.save_job', { defaultValue: 'Salvează jobul' })}
          title={favoriteJobIds.has(job.id) ? t('jobDetail.remove_saved') : t('jobDetail.save_job', { defaultValue: 'Salvează jobul' })}
        >
          <FavoriteStar filled={favoriteJobIds.has(job.id)} />
        </button>
        <Link
          to={`/dashboard/jobs/${job.id}/applications`}
          className="emp-jobs-row__link"
        >
          {t('employerJobs.view_applications', 'Vezi aplicațiile')}
        </Link>
        <EmpButton
          variant="danger"
          disabled={submittingJob === job.id}
          onClick={() => handleCloseJob(job)}
        >
          {job.status === 'inchis' ? 'Redeschide' : 'Închide'}
        </EmpButton>
      </div>
    ),
  }))

  return (
    <EmpLayout title={t('employerJobs.title', 'Joburi')} subtitle={t('employerJobs.subtitle', 'Gestionează anunțurile tale de angajare.')}>
      {error && <div className="emp-alert emp-alert--error" role="alert">{error}</div>}

      <EmpSectionHeader
        title={t('employerJobs.title', 'Joburi')}
        action={
          <Link to="/dashboard/jobs/new" className="emp-btn emp-btn--primary">
            + {t('employerJobs.post_new', 'Publice un job nou')}
          </Link>
        }
      />

      <div className="emp-stats-grid">
        <EmpStatCard label={t('employerJobs.active', 'Active')} value={activeCount} icon="briefcase" tone="green" />
        <EmpStatCard label={t('employerJobs.suspended', 'Suspendate')} value={suspendedCount} icon="clock" tone="amber" />
        <EmpStatCard label={t('employerJobs.closed', 'Închise')} value={closedCount} icon="x-circle" tone="red" />
      </div>

      {jobs.length === 0 ? (
        <EmpCard className="emp-jobs-empty-card">
          <EmpEmptyState
            title={t('employerJobs.empty_title', 'Nu ai încă joburi')}
            description={t('employerJobs.empty_copy', 'Publice primul tău anunț de angajare pentru a primi aplicații.')}
            actionLabel={t('employerJobs.post_new', 'Publice un job nou')}
            actionTo="/dashboard/jobs/new"
            icon="briefcase"
            tone="muted"
          />
        </EmpCard>
      ) : (
        <EmpCard className="emp-jobs-table-card">
          <EmpTable columns={columns} rows={rows} rowKey="id" emptyMessage={t('employerJobs.empty_title', 'Nu există înregistrări')} />
        </EmpCard>
      )}
    </EmpLayout>
  )
}
