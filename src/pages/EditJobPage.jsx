import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import JobForm, { validateJobForm } from '../components/employer/JobForm'
import './employer.css'

export default function EditJobPage() {
  const { id } = useParams()
  const { profile } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [companyName, setCompanyName] = useState('')

  const [form, setForm] = useState({
    title: '',
    description: '',
    responsibilities: '',
    requirements: '',
    benefits: '',
    country: '',
    city: '',
    work_mode: 'on-site',
    experience_level: 'entry',
    job_type: 'full-time',
    salary_min: '',
    salary_max: '',
    status: 'activ',
  })

  const loadJob = useCallback(async () => {
    if (!id || !profile?.id) return
    setLoading(true)
    setLoadError('')
    try {
      const { data, error: fetchError } = await supabase
        .from('jobs')
        .select('*, companies ( name )')
        .eq('id', id)
        .single()

      if (fetchError || !data) {
        setLoadError(t('editJob.err_load', { defaultValue: 'Could not load this job listing.' }))
        return
      }

      setCompanyName(data.companies?.name || '')
      setForm({
        title: data.title || '',
        description: data.description || '',
        responsibilities: data.responsibilities || '',
        requirements: data.requirements || '',
        benefits: data.benefits || '',
        country: data.country || '',
        city: data.city || '',
        work_mode: data.work_mode || (data.is_remote ? 'remote' : 'on-site'),
        experience_level: data.experience_level || 'entry',
        job_type: data.job_type || 'full-time',
        salary_min: data.salary_min ?? '',
        salary_max: data.salary_max ?? '',
        status: data.status || 'activ',
      })
    } catch {
      setLoadError(t('editJob.err_load', { defaultValue: 'Could not load this job listing.' }))
    } finally {
      setLoading(false)
    }
  }, [id, profile?.id, t])

  useEffect(() => {
    loadJob()
  }, [loadJob])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const validationErr = validateJobForm(form, t)
    if (validationErr) {
      setError(validationErr)
      return
    }

    setSubmitting(true)
    try {
      const { error: updateErr } = await supabase
        .from('jobs')
        .update({
          title: form.title.trim(),
          description: form.description.trim() || null,
          responsibilities: form.responsibilities.trim(),
          requirements: form.requirements.trim(),
          benefits: form.benefits.trim() || null,
          country: form.country.trim() || null,
          city: form.city.trim() || null,
          work_mode: form.work_mode,
          is_remote: form.work_mode === 'remote',
          experience_level: form.experience_level,
          job_type: form.job_type,
          salary_min: form.salary_min !== '' ? Number(form.salary_min) : null,
          salary_max: form.salary_max !== '' ? Number(form.salary_max) : null,
        })
        .eq('id', id)

      if (updateErr) throw updateErr
      navigate('/jobs')
    } catch (err) {
      setError(err.message || t('editJob.err_update', { defaultValue: 'Failed to save changes.' }))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="emp-page">
        <div className="emp-empty">{t('common.loading', { defaultValue: 'Loading...' })}</div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="emp-page emp-page--narrow">
        <div className="emp-card emp-empty">
          <h1 className="emp-empty__title">{t('editJob.err_load_title', { defaultValue: 'Job not available' })}</h1>
          <p className="emp-empty__desc">{loadError}</p>
          <div className="emp-header__actions" style={{ justifyContent: 'center' }}>
            <button type="button" onClick={loadJob} className="emp-btn emp-btn--primary">
              {t('common.retry', { defaultValue: 'Retry' })}
            </button>
            <Link to="/jobs" className="emp-btn emp-btn--secondary">
              {t('editJob.back_to_listings', { defaultValue: 'Back to listings' })}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="emp-page">
      <header className="emp-header">
        <div>
          <h1 className="emp-title">{t('editJob.title', { defaultValue: 'Edit job listing' })}</h1>
          <p className="emp-subtitle">{t('editJob.subtitle', { defaultValue: 'Update role details and preview changes.' })}</p>
        </div>
      </header>

      <JobForm
        mode="edit"
        form={form}
        onChange={handleChange}
        onWorkModeChange={(work_mode) => setForm((prev) => ({ ...prev, work_mode }))}
        onSubmit={handleSubmit}
        submitting={submitting}
        error={error}
        companyName={companyName}
        cancelTo="/jobs"
        submitLabel={t('editJob.save_btn', { defaultValue: 'Save changes' })}
        cancelLabel={t('editJob.cancel_btn', { defaultValue: 'Cancel' })}
      />
    </div>
  )
}
