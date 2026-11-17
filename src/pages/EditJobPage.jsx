import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import {
  EXPERIENCE_LEVEL_OPTIONS,
  JOB_TYPE_OPTIONS,
  WORK_MODE_OPTIONS,
} from '../lib/jobConstants'

export default function EditJobPage() {
  const { id } = useParams()
  const { profile } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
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

  useEffect(() => {
    if (!id || !profile?.id) return
    let mounted = true

    async function loadJob() {
      const { data, error: fetchError } = await supabase
        .from('jobs')
        .select('*, companies ( name )')
        .eq('id', id)
        .single()

      if (!mounted) return
      if (fetchError || !data) {
        setError(t('createJob.err_publish'))
        setLoading(false)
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
      setLoading(false)
    }

    loadJob()
    return () => { mounted = false }
  }, [id, profile?.id, t])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!form.title.trim()) {
      setError(t('createJob.err_title_required'))
      return
    }
    if (!form.description.trim()) {
      setError(t('createJob.err_desc_required'))
      return
    }
    if (form.work_mode !== 'remote' && (!form.country.trim() || !form.city.trim())) {
      setError(t('createJob.err_location_required'))
      return
    }
    if (form.salary_min !== '' && form.salary_max !== '' && Number(form.salary_min) > Number(form.salary_max)) {
      setError(t('createJob.err_salary_range'))
      return
    }

    setSubmitting(true)
    try {
      const { error: updateError } = await supabase
        .from('jobs')
        .update({
          title: form.title.trim(),
          description: form.description.trim(),
          responsibilities: form.responsibilities.trim(),
          requirements: form.requirements.trim(),
          benefits: form.benefits.trim(),
          country: form.country.trim() || null,
          city: form.city.trim() || null,
          work_mode: form.work_mode,
          is_remote: form.work_mode === 'remote',
          experience_level: form.experience_level,
          job_type: form.job_type,
          salary_min: form.salary_min !== '' ? Number(form.salary_min) : null,
          salary_max: form.salary_max !== '' ? Number(form.salary_max) : null,
          status: form.status,
        })
        .eq('id', id)

      if (updateError) throw updateError
      navigate('/jobs')
    } catch (err) {
      setError(err.message || t('createJob.err_publish'))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div style={{ maxWidth: '760px', margin: '0 auto', padding: '48px 24px', textAlign: 'center', color: '#6b7280' }}>
        {t('createJob.loading')}
      </div>
    )
  }

  return (
    <div style={{ maxWidth: '760px', margin: '0 auto', padding: '32px 24px 72px' }}>
      <div style={{ marginBottom: '24px' }}>
        <Link to="/jobs" style={{ fontSize: '0.85rem', color: '#6b7280', textDecoration: 'none' }}>
          ← {t('createJob.back_to_jobs')}
        </Link>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#111827', margin: '8px 0 2px' }}>
          {form.title || t('createJob.title')}
        </h1>
        {companyName && <p style={{ fontSize: '0.875rem', color: '#059669', fontWeight: 600, margin: 0 }}>{companyName}</p>}
      </div>

      {error && (
        <div role="alert" style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '12px 16px', borderRadius: '8px', fontSize: '0.875rem', marginBottom: '20px' }}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <section style={cardStyle}>
          <div style={fieldGroupStyle}>
            <label style={labelStyle} htmlFor="edit-title">{t('createJob.job_title_label')}</label>
            <input id="edit-title" type="text" name="title" value={form.title} onChange={handleChange} required style={inputStyle} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle} htmlFor="edit-exp">{t('createJob.experience_label')}</label>
              <select id="edit-exp" name="experience_level" value={form.experience_level} onChange={handleChange} style={inputStyle}>
                {EXPERIENCE_LEVEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{t(opt.i18nKey, opt.fallback)}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle} htmlFor="edit-type">{t('createJob.job_type_label')}</label>
              <select id="edit-type" name="job_type" value={form.job_type} onChange={handleChange} style={inputStyle}>
                {JOB_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{t(opt.i18nKey, opt.fallback)}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle} htmlFor="edit-status">{t('employerDashboard.col_status')}</label>
              <select id="edit-status" name="status" value={form.status} onChange={handleChange} style={inputStyle}>
                <option value="activ">{t('employerDashboard.status_activ')}</option>
                <option value="suspendat">{t('employerDashboard.status_suspendat')}</option>
                <option value="inchis">{t('employerDashboard.status_inchis')}</option>
              </select>
            </div>
          </div>
        </section>

        <section style={cardStyle}>
          <div style={fieldGroupStyle}>
            <label style={labelStyle} htmlFor="edit-desc">{t('createJob.summary_label')}</label>
            <textarea id="edit-desc" name="description" value={form.description} onChange={handleChange} required rows={4} style={textareaStyle} />
          </div>
          <div style={fieldGroupStyle}>
            <label style={labelStyle} htmlFor="edit-resp">{t('createJob.responsibilities_label')}</label>
            <textarea id="edit-resp" name="responsibilities" value={form.responsibilities} onChange={handleChange} required rows={4} style={textareaStyle} />
          </div>
          <div style={fieldGroupStyle}>
            <label style={labelStyle} htmlFor="edit-req">{t('createJob.requirements_label')}</label>
            <textarea id="edit-req" name="requirements" value={form.requirements} onChange={handleChange} required rows={4} style={textareaStyle} />
          </div>
          <div>
            <label style={labelStyle} htmlFor="edit-ben">{t('createJob.benefits_label')}</label>
            <textarea id="edit-ben" name="benefits" value={form.benefits} onChange={handleChange} rows={3} style={textareaStyle} />
          </div>
        </section>

        <section style={cardStyle}>
          <div style={fieldGroupStyle}>
            <span style={labelStyle}>{t('createJob.work_mode_label')}</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              {WORK_MODE_OPTIONS.map((mode) => {
                const active = form.work_mode === mode.value
                return (
                  <button
                    key={mode.value}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, work_mode: mode.value }))}
                    style={{
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: active ? '1.5px solid #059669' : '1px solid #d1d5db',
                      backgroundColor: active ? '#ecfdf5' : '#ffffff',
                      color: active ? '#047857' : '#374151',
                      fontWeight: active ? 600 : 500,
                      fontSize: '0.875rem',
                      cursor: 'pointer',
                    }}
                  >
                    {t(mode.i18nKey, mode.fallback)}
                  </button>
                )
              })}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '16px' }}>
            <div>
              <label style={labelStyle} htmlFor="edit-country">{t('createJob.country_label')}</label>
              <input id="edit-country" type="text" name="country" value={form.country} onChange={handleChange} required={form.work_mode !== 'remote'} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle} htmlFor="edit-city">{t('createJob.city_label')}</label>
              <input id="edit-city" type="text" name="city" value={form.city} onChange={handleChange} required={form.work_mode !== 'remote'} style={inputStyle} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div>
              <label style={labelStyle} htmlFor="edit-sal-min">{t('createJob.salary_min_label')}</label>
              <input id="edit-sal-min" type="number" min="0" name="salary_min" value={form.salary_min} onChange={handleChange} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle} htmlFor="edit-sal-max">{t('createJob.salary_max_label')}</label>
              <input id="edit-sal-max" type="number" min="0" name="salary_max" value={form.salary_max} onChange={handleChange} style={inputStyle} />
            </div>
          </div>
        </section>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <Link to="/jobs" style={{ padding: '9px 16px', fontSize: '0.875rem', fontWeight: 600, color: '#374151', backgroundColor: '#ffffff', border: '1px solid #d1d5db', borderRadius: '8px', textDecoration: 'none' }}>
            {t('addCompany.cancel')}
          </Link>
          <button type="submit" disabled={submitting} style={{ padding: '10px 20px', fontSize: '0.875rem', fontWeight: 600, color: '#ffffff', backgroundColor: '#059669', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>
            {submitting ? t('employerProfile.saving') : t('employerProfile.save_changes')}
          </button>
        </div>
      </form>
    </div>
  )
}

const cardStyle = { backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '10px', padding: '24px' }
const fieldGroupStyle = { marginBottom: '16px' }
const labelStyle = { display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: '#374151', marginBottom: '6px' }
const inputStyle = { width: '100%', padding: '9px 12px', fontSize: '0.875rem', color: '#111827', backgroundColor: '#ffffff', border: '1px solid #d1d5db', borderRadius: '8px', outline: 'none', boxSizing: 'border-box' }
const textareaStyle = { ...inputStyle, resize: 'vertical', lineHeight: 1.5, fontFamily: 'inherit' }