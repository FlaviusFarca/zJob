import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import {
  EXPERIENCE_LEVEL_OPTIONS,
  JOB_TYPE_OPTIONS,
  WORK_MODE_OPTIONS,
} from '../lib/jobConstants'

const DRAFT_KEY = 'zjob_draft_job'

export default function CreateJobPage() {
  const { profile } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [myCompanies, setMyCompanies] = useState([])
  const [suggestedCompany, setSuggestedCompany] = useState(null)
  const [joiningSuggested, setJoiningSuggested] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [draftNotice, setDraftNotice] = useState('')

  const [form, setForm] = useState({
    company_id: '',
    title: '',
    description: '',
    responsibilities: '',
    requirements: '',
    benefits: '',
    country: 'România',
    city: '',
    work_mode: 'on-site',
    experience_level: 'entry',
    job_type: 'full-time',
    salary_min: '',
    salary_max: '',
  })

  useEffect(() => {
    if (!profile?.id) return
    let isMounted = true

    async function loadCompanies() {
      const [membersRes, domainMatchRes] = await Promise.all([
        supabase
          .from('company_members')
          .select('role, companies ( id, name, status )')
          .eq('user_id', profile.id),
        supabase.rpc('find_company_by_email_domain'),
      ])

      if (!isMounted) return

      const list = (membersRes.data || [])
        .map((m) => m.companies)
        .filter(Boolean)

      setMyCompanies(list)

      if (list.length > 0) {
        setForm((f) => ({
          ...f,
          company_id: list.some((c) => c.id === f.company_id) ? f.company_id : list[0].id,
        }))
      }

      if (
        domainMatchRes.data &&
        !list.some((c) => c.id === domainMatchRes.data.id)
      ) {
        setSuggestedCompany(domainMatchRes.data)
      }

      setLoading(false)
    }

    loadCompanies()
    return () => { isMounted = false }
  }, [profile?.id])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY)
      if (raw) {
        const draft = JSON.parse(raw)
        setForm((prev) => ({
          ...prev,
          ...draft,
          company_id: prev.company_id || draft.company_id || '',
        }))
      }
    } catch {
      // ignore parse errors
    }
  }, [])

  useEffect(() => {
    if (!form.title && !form.description && !form.requirements) return
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(form))
    } catch {
      // ignore quota errors
    }
  }, [form])

  const handleJoinSuggested = async () => {
    if (!suggestedCompany) return
    setJoiningSuggested(true)
    setError('')
    try {
      const { data, error: rpcError } = await supabase.rpc('join_company_by_domain', {
        p_company_id: suggestedCompany.id,
      })
      if (rpcError) throw rpcError
      if (!data?.ok) throw new Error(t('createJob.err_join_domain'))

      const joined = { id: suggestedCompany.id, name: suggestedCompany.name }
      setMyCompanies((prev) => [joined, ...prev])
      setForm((f) => ({ ...f, company_id: joined.id }))
      setSuggestedCompany(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setJoiningSuggested(false)
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((f) => ({ ...f, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!form.company_id) {
      setError(t('createJob.err_no_company'))
      return
    }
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
    if (form.salary_min && form.salary_max && Number(form.salary_min) > Number(form.salary_max)) {
      setError(t('createJob.err_salary_range'))
      return
    }

    setSubmitting(true)
    try {
      const { data, error: insertError } = await supabase
        .from('jobs')
        .insert({
          company_id: form.company_id,
          posted_by: profile.id,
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
          salary_min: form.salary_min ? Number(form.salary_min) : null,
          salary_max: form.salary_max ? Number(form.salary_max) : null,
          status: 'activ',
        })
        .select()
        .single()

      if (insertError) throw insertError

      try {
        localStorage.removeItem(DRAFT_KEY)
      } catch {
        // ignore
      }

      navigate(`/dashboard/jobs/${data.id}/applications`)
    } catch (err) {
      setError(err.message || t('createJob.err_publish'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleSaveDraft = () => {
    if (!form.title.trim() && !form.description.trim() && !form.requirements.trim()) {
      setError(t('createJob.err_draft_empty'))
      return
    }
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(form))
      setError('')
      setDraftNotice(t('createJob.draft_saved'))
      setTimeout(() => setDraftNotice(''), 3000)
    } catch {
      setError(t('createJob.err_draft_save'))
    }
  }

  const handleClearDraft = () => {
    setForm({
      company_id: myCompanies[0]?.id || '',
      title: '',
      description: '',
      responsibilities: '',
      requirements: '',
      benefits: '',
      country: 'România',
      city: '',
      work_mode: 'on-site',
      experience_level: 'entry',
      job_type: 'full-time',
      salary_min: '',
      salary_max: '',
    })
    try {
      localStorage.removeItem(DRAFT_KEY)
    } catch {
      // ignore
    }
    setError('')
    setDraftNotice('')
  }

  if (loading) {
    return (
      <div style={{ maxWidth: '960px', margin: '0 auto', padding: '48px 24px', textAlign: 'center', color: '#6b7280', fontSize: '0.9rem' }}>
        {t('createJob.loading')}
      </div>
    )
  }

  if (myCompanies.length === 0) {
    return (
      <div style={{ maxWidth: '640px', margin: '0 auto', padding: '48px 24px 80px' }}>
        <div style={{ marginBottom: '20px' }}>
          <Link to="/jobs" style={{ fontSize: '0.875rem', color: '#6b7280', textDecoration: 'none' }}>
            ← {t('createJob.back_to_jobs')}
          </Link>
        </div>

        <div
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e5e7eb',
            borderRadius: '12px',
            padding: '36px 32px',
          }}
        >
          <div
            style={{
              display: 'inline-block',
              fontSize: '0.75rem',
              fontWeight: 600,
              padding: '4px 10px',
              borderRadius: '999px',
              backgroundColor: '#f3f4f6',
              color: '#374151',
              border: '1px solid #e5e7eb',
              marginBottom: '14px',
            }}
          >
            {t('createJob.badge_required')}
          </div>

          <h1 style={{ fontSize: '1.375rem', fontWeight: 700, color: '#111827', margin: '0 0 8px', letterSpacing: '-0.01em' }}>
            {t('createJob.required_title')}
          </h1>

          <p style={{ fontSize: '0.9rem', color: '#4b5563', lineHeight: 1.6, margin: '0 0 24px' }}>
            {t('createJob.required_desc')}
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
            {suggestedCompany && (
              <button
                type="button"
                disabled={joiningSuggested}
                onClick={handleJoinSuggested}
                style={{ ...primaryBtnStyle, border: 'none', cursor: 'pointer' }}
              >
                {joiningSuggested
                  ? t('createJob.joining')
                  : t('createJob.join_specific_company', { company: suggestedCompany.name })}
              </button>
            )}
            <Link
              to="/dashboard/company/new"
              style={suggestedCompany ? secondaryBtnStyle : primaryBtnStyle}
            >
              + {t('createJob.register_company')}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const activeCompanyName =
    myCompanies.find((c) => c.id === form.company_id)?.name || t('createJob.preview_company')

  const selectedWorkMode = WORK_MODE_OPTIONS.find((m) => m.value === form.work_mode)
  const selectedExpLevel = EXPERIENCE_LEVEL_OPTIONS.find((e) => e.value === form.experience_level)
  const selectedJobType = JOB_TYPE_OPTIONS.find((j) => j.value === form.job_type)

  const previewLocation = [form.city.trim(), form.country.trim()].filter(Boolean).join(', ') ||
    (form.work_mode === 'remote' ? t('createJob.preview_remote') : t('createJob.preview_no_location'))

  const previewSalary = form.salary_min && form.salary_max
    ? `${Number(form.salary_min).toLocaleString()} – ${Number(form.salary_max).toLocaleString()} RON`
    : form.salary_min
      ? t('createJob.salary_from', { amount: Number(form.salary_min).toLocaleString() })
      : form.salary_max
        ? t('createJob.salary_up_to', { amount: Number(form.salary_max).toLocaleString() })
        : null

  return (
    <div style={{ maxWidth: '1040px', margin: '0 auto', padding: '32px 24px 72px' }}>
      <div style={{ marginBottom: '28px' }}>
        <Link to="/jobs" style={{ fontSize: '0.85rem', color: '#6b7280', textDecoration: 'none' }}>
          ← {t('createJob.back_to_jobs')}
        </Link>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px', marginTop: '8px' }}>
          <div>
            <h1 style={{ fontSize: '1.625rem', fontWeight: 700, color: '#111827', margin: 0, letterSpacing: '-0.02em' }}>
              {t('createJob.title')}
            </h1>
            <p style={{ fontSize: '0.9rem', color: '#6b7280', margin: '4px 0 0' }}>
              {t('createJob.subtitle')}
            </p>
          </div>
          {draftNotice && (
            <span style={{ fontSize: '0.8125rem', color: '#047857', fontWeight: 500 }}>
              ✓ {draftNotice}
            </span>
          )}
        </div>
      </div>

      {suggestedCompany && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            backgroundColor: '#ecfdf5',
            border: '1px solid #a7f3d0',
            borderRadius: '10px',
            padding: '14px 18px',
            marginBottom: '20px',
          }}
        >
          <div style={{ fontSize: '0.875rem', color: '#065f46' }}>
            {t('createJob.domain_match_notice', {
              company: suggestedCompany.name,
              domain: suggestedCompany.domain,
            })}
          </div>
          <button
            type="button"
            disabled={joiningSuggested}
            onClick={handleJoinSuggested}
            style={{ ...primaryBtnStyle, border: 'none', cursor: 'pointer', padding: '7px 14px', fontSize: '0.8125rem' }}
          >
            {joiningSuggested ? t('createJob.joining') : t('createJob.join_team_btn')}
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            padding: '12px 16px',
            borderRadius: '8px',
            fontSize: '0.875rem',
            marginBottom: '20px',
          }}
        >
          {error}
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) 310px',
          gap: '28px',
          alignItems: 'start',
        }}
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Secțiunea 1: Companie & Rol */}
          <section style={cardStyle}>
            <h2 style={sectionTitleStyle}>{t('createJob.section_basics')}</h2>

            <div style={fieldGroupStyle}>
              <label style={labelStyle} htmlFor="company-select">
                {t('createJob.company_label')}
              </label>
              <select
                id="company-select"
                name="company_id"
                value={form.company_id}
                onChange={handleChange}
                required
                style={inputStyle}
              >
                {myCompanies.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div style={fieldGroupStyle}>
              <label style={labelStyle} htmlFor="job-title">
                {t('createJob.job_title_label')}
              </label>
              <input
                id="job-title"
                type="text"
                name="title"
                value={form.title}
                onChange={handleChange}
                required
                placeholder={t('createJob.job_title_placeholder')}
                style={inputStyle}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div>
                <label style={labelStyle} htmlFor="experience-level">
                  {t('createJob.experience_label')}
                </label>
                <select
                  id="experience-level"
                  name="experience_level"
                  value={form.experience_level}
                  onChange={handleChange}
                  style={inputStyle}
                >
                  {EXPERIENCE_LEVEL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {t(opt.i18nKey, opt.fallback)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={labelStyle} htmlFor="job-type">
                  {t('createJob.job_type_label')}
                </label>
                <select
                  id="job-type"
                  name="job_type"
                  value={form.job_type}
                  onChange={handleChange}
                  style={inputStyle}
                >
                  {JOB_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {t(opt.i18nKey, opt.fallback)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Secțiunea 2: Descrierea rolului */}
          <section style={cardStyle}>
            <h2 style={sectionTitleStyle}>{t('createJob.section_description')}</h2>

            <div style={fieldGroupStyle}>
              <label style={labelStyle} htmlFor="job-description">
                {t('createJob.summary_label')}
              </label>
              <textarea
                id="job-description"
                name="description"
                value={form.description}
                onChange={handleChange}
                required
                rows={4}
                placeholder={t('createJob.summary_placeholder')}
                style={textareaStyle}
              />
            </div>

            <div style={fieldGroupStyle}>
              <label style={labelStyle} htmlFor="job-responsibilities">
                {t('createJob.responsibilities_label')}
              </label>
              <textarea
                id="job-responsibilities"
                name="responsibilities"
                value={form.responsibilities}
                onChange={handleChange}
                required
                rows={4}
                placeholder={t('createJob.responsibilities_placeholder')}
                style={textareaStyle}
              />
            </div>

            <div style={fieldGroupStyle}>
              <label style={labelStyle} htmlFor="job-requirements">
                {t('createJob.requirements_label')}
              </label>
              <textarea
                id="job-requirements"
                name="requirements"
                value={form.requirements}
                onChange={handleChange}
                required
                rows={4}
                placeholder={t('createJob.requirements_placeholder')}
                style={textareaStyle}
              />
            </div>

            <div>
              <label style={labelStyle} htmlFor="job-benefits">
                {t('createJob.benefits_label')}{' '}
                <span style={{ fontWeight: 400, color: '#9ca3af' }}>({t('createJob.optional')})</span>
              </label>
              <textarea
                id="job-benefits"
                name="benefits"
                value={form.benefits}
                onChange={handleChange}
                rows={3}
                placeholder={t('createJob.benefits_placeholder')}
                style={textareaStyle}
              />
            </div>
          </section>

          {/* Secțiunea 3: Locație (introducere liberă) & compensație */}
          <section style={cardStyle}>
            <h2 style={sectionTitleStyle}>{t('createJob.section_location')}</h2>

            <div style={fieldGroupStyle}>
              <span style={labelStyle}>{t('createJob.work_mode_label')}</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                {WORK_MODE_OPTIONS.map((mode) => {
                  const active = form.work_mode === mode.value
                  return (
                    <button
                      key={mode.value}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          work_mode: mode.value,
                        }))
                      }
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
                <label style={labelStyle} htmlFor="job-country">
                  {t('createJob.country_label')}{' '}
                  {form.work_mode === 'remote' && (
                    <span style={{ fontWeight: 400, color: '#9ca3af' }}>({t('createJob.optional')})</span>
                  )}
                </label>
                <input
                  id="job-country"
                  type="text"
                  name="country"
                  value={form.country}
                  onChange={handleChange}
                  required={form.work_mode !== 'remote'}
                  placeholder={
                    form.work_mode === 'remote'
                      ? t('createJob.country_remote_placeholder')
                      : t('createJob.country_placeholder')
                  }
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle} htmlFor="job-city">
                  {t('createJob.city_label')}{' '}
                  {form.work_mode === 'remote' && (
                    <span style={{ fontWeight: 400, color: '#9ca3af' }}>({t('createJob.optional')})</span>
                  )}
                </label>
                <input
                  id="job-city"
                  type="text"
                  name="city"
                  value={form.city}
                  onChange={handleChange}
                  required={form.work_mode !== 'remote'}
                  placeholder={
                    form.work_mode === 'remote'
                      ? t('createJob.city_remote_placeholder')
                      : t('createJob.city_placeholder')
                  }
                  style={inputStyle}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div>
                <label style={labelStyle} htmlFor="salary-min">
                  {t('createJob.salary_min_label')}{' '}
                  <span style={{ fontWeight: 400, color: '#9ca3af' }}>({t('createJob.optional')})</span>
                </label>
                <input
                  id="salary-min"
                  type="number"
                  min="0"
                  name="salary_min"
                  value={form.salary_min}
                  onChange={handleChange}
                  placeholder="5000"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle} htmlFor="salary-max">
                  {t('createJob.salary_max_label')}{' '}
                  <span style={{ fontWeight: 400, color: '#9ca3af' }}>({t('createJob.optional')})</span>
                </label>
                <input
                  id="salary-max"
                  type="number"
                  min="0"
                  name="salary_max"
                  value={form.salary_max}
                  onChange={handleChange}
                  placeholder="8000"
                  style={inputStyle}
                />
              </div>
            </div>
          </section>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', paddingTop: '4px' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" onClick={handleSaveDraft} disabled={submitting} style={secondaryBtnStyle}>
                {t('createJob.save_draft')}
              </button>
              <button type="button" onClick={handleClearDraft} disabled={submitting} style={ghostBtnStyle}>
                {t('createJob.clear_draft')}
              </button>
            </div>

            <button type="submit" disabled={submitting} style={{ ...primaryBtnStyle, border: 'none', cursor: 'pointer' }}>
              {submitting ? t('createJob.publishing') : t('createJob.publish')}
            </button>
          </div>
        </form>

        {/* Live Preview Card */}
        <aside style={{ position: 'sticky', top: '24px' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#6b7280', marginBottom: '10px' }}>
            {t('createJob.preview_heading')}
          </div>
          <div
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid #e5e7eb',
              borderRadius: '10px',
              padding: '20px',
            }}
          >
            <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#059669', marginBottom: '4px' }}>
              {activeCompanyName}
            </div>
            <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#111827', lineHeight: 1.35, marginBottom: '10px' }}>
              {form.title.trim() || t('createJob.preview_title')}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '14px' }}>
              {selectedWorkMode && (
                <span style={tagStyle}>{t(selectedWorkMode.i18nKey, selectedWorkMode.fallback)}</span>
              )}
              {selectedJobType && (
                <span style={tagStyle}>{t(selectedJobType.i18nKey, selectedJobType.fallback)}</span>
              )}
              {selectedExpLevel && (
                <span style={tagStyle}>{t(selectedExpLevel.i18nKey, selectedExpLevel.fallback)}</span>
              )}
            </div>

            <div style={{ fontSize: '0.8125rem', color: '#4b5563', marginBottom: previewSalary ? '8px' : '0' }}>
              {previewLocation}
            </div>

            {previewSalary && (
              <div style={{ fontSize: '0.875rem', fontWeight: 600, color: '#111827' }}>
                {previewSalary}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}

const cardStyle = {
  backgroundColor: '#ffffff',
  border: '1px solid #e5e7eb',
  borderRadius: '10px',
  padding: '24px',
}

const sectionTitleStyle = {
  fontSize: '1rem',
  fontWeight: 700,
  color: '#111827',
  margin: '0 0 18px',
  paddingBottom: '12px',
  borderBottom: '1px solid #f3f4f6',
}

const fieldGroupStyle = {
  marginBottom: '16px',
}

const labelStyle = {
  display: 'block',
  fontSize: '0.8125rem',
  fontWeight: 600,
  color: '#374151',
  marginBottom: '6px',
}

const inputStyle = {
  width: '100%',
  padding: '9px 12px',
  fontSize: '0.875rem',
  color: '#111827',
  backgroundColor: '#ffffff',
  border: '1px solid #d1d5db',
  borderRadius: '8px',
  outline: 'none',
  boxSizing: 'border-box',
}

const textareaStyle = {
  ...inputStyle,
  resize: 'vertical',
  lineHeight: 1.5,
  fontFamily: 'inherit',
}

const primaryBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: '#059669',
  color: '#ffffff',
  fontWeight: 600,
  fontSize: '0.875rem',
  padding: '10px 18px',
  borderRadius: '8px',
  textDecoration: 'none',
}

const secondaryBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: '#ffffff',
  color: '#111827',
  fontWeight: 600,
  fontSize: '0.875rem',
  padding: '9px 16px',
  borderRadius: '8px',
  border: '1px solid #d1d5db',
  textDecoration: 'none',
  cursor: 'pointer',
}

const ghostBtnStyle = {
  backgroundColor: 'transparent',
  color: '#6b7280',
  fontWeight: 500,
  fontSize: '0.875rem',
  padding: '9px 12px',
  borderRadius: '8px',
  border: 'none',
  cursor: 'pointer',
}

const tagStyle = {
  fontSize: '0.75rem',
  fontWeight: 500,
  color: '#374151',
  backgroundColor: '#f3f4f6',
  padding: '3px 8px',
  borderRadius: '6px',
}