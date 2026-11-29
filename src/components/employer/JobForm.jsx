import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  EXPERIENCE_LEVEL_OPTIONS,
  JOB_TYPE_OPTIONS,
  WORK_MODE_OPTIONS,
} from '../../lib/jobConstants'
import { formatJobSalary } from '../../lib/jobFormatting'
import CompanyAvatar from '../CompanyAvatar'
import JobMetaChips from '../JobMetaChips'
import '../../pages/employer.css'

export function validateJobForm(form, t) {
  if (!form.title?.trim()) {
    return t('createJob.err_title_required', { defaultValue: 'Job title is required.' })
  }
  if (!form.responsibilities?.trim()) {
    return t('createJob.err_responsibilities_required', { defaultValue: 'Responsibilities are required.' })
  }
  if (!form.requirements?.trim()) {
    return t('createJob.err_requirements_required', { defaultValue: 'Requirements are required.' })
  }

  const rawMin = form.salary_min !== '' && form.salary_min !== null && form.salary_min !== undefined
    ? Number(form.salary_min)
    : null
  const rawMax = form.salary_max !== '' && form.salary_max !== null && form.salary_max !== undefined
    ? Number(form.salary_max)
    : null

  if (rawMin !== null && (Number.isNaN(rawMin) || rawMin < 0)) {
    return t('createJob.err_salary_invalid', { defaultValue: 'Salary must be a valid non-negative number.' })
  }
  if (rawMax !== null && (Number.isNaN(rawMax) || rawMax < 0)) {
    return t('createJob.err_salary_invalid', { defaultValue: 'Salary must be a valid non-negative number.' })
  }
  if (rawMin !== null && rawMax !== null && rawMin > rawMax) {
    return t('createJob.err_salary_range', { defaultValue: 'Minimum salary cannot exceed maximum salary.' })
  }

  return ''
}

export default function JobForm({
  mode = 'create',
  form,
  onChange,
  onWorkModeChange,
  onSubmit,
  submitting = false,
  error = '',
  companies = [],
  companyName = '',
  cancelTo = '/jobs',
  submitLabel,
  cancelLabel,
}) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage?.startsWith('en') ? 'en-GB' : 'ro-RO'

  const selectedCompany = companies.find((c) => c.id === form.company_id)
  const previewCompanyName = mode === 'edit'
    ? companyName
    : (selectedCompany?.name || t('createJob.preview_company_fallback', { defaultValue: 'Your company' }))
  const isPendingCompany = mode === 'create' && selectedCompany?.status === 'pending'

  const previewSalary = formatJobSalary(
    form.salary_min ? Number(form.salary_min) : null,
    form.salary_max ? Number(form.salary_max) : null,
    t,
    locale
  )

  const previewLocation = [form.city?.trim(), form.country?.trim()].filter(Boolean).join(', ')
    || (form.work_mode === 'remote'
      ? t('employerJobs.location_anywhere', { defaultValue: 'Anywhere' })
      : t('createJob.preview_location_fallback', { defaultValue: 'Location' }))

  const errorAlertRef = useRef(null)

  useEffect(() => {
    if (error && errorAlertRef.current) {
      errorAlertRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [error])

  return (
    <div className="job-form-layout">
      <form onSubmit={onSubmit} className="emp-card job-form-card" noValidate>
        {error && (
          <div ref={errorAlertRef} role="alert" className="emp-alert emp-alert--error">
            {error}
          </div>
        )}

        {/* Section 1: Company & Role */}
        <div className="job-form-section">
          <h2 className="job-form-section__title">{t('createJob.section_basics', { defaultValue: 'Role details' })}</h2>

          {mode === 'create' ? (
            <div className="job-form-field">
              <label className="job-form-label" htmlFor="job-company">
                {t('createJob.company_label', { defaultValue: 'Company' })}
              </label>
              <select
                id="job-company"
                name="company_id"
                value={form.company_id}
                onChange={onChange}
                className="job-form-input"
                required
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.status === 'pending' ? ` (${t('companies.status_pending', { defaultValue: 'Pending' })})` : ''}
                  </option>
                ))}
              </select>
              {isPendingCompany && (
                <p className="job-form-warn">
                  {t('createJob.pending_company_warn', {
                    defaultValue: 'This company is pending verification. Your job will be visible once verified.',
                  })}
                </p>
              )}
            </div>
          ) : (
            <div className="job-form-field">
              <span className="job-form-label">{t('createJob.company_label', { defaultValue: 'Company' })}</span>
              <div className="job-form-readonly">{companyName || '—'}</div>
            </div>
          )}

          <div className="job-form-field">
            <label className="job-form-label" htmlFor="job-title">
              {t('createJob.title_label', { defaultValue: 'Job title' })}
            </label>
            <input
              id="job-title"
              type="text"
              name="title"
              required
              maxLength={120}
              value={form.title}
              onChange={onChange}
              placeholder={t('createJob.title_placeholder', { defaultValue: 'e.g. Frontend Developer (React)' })}
              className="job-form-input"
            />
          </div>

          <div className="job-form-field">
            <span className="job-form-label" id="work-mode-label">
              {t('createJob.work_mode_label', { defaultValue: 'Work mode' })}
            </span>
            <div className="job-form-radios" role="radiogroup" aria-labelledby="work-mode-label">
              {WORK_MODE_OPTIONS.map((opt) => {
                const active = form.work_mode === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-pressed={active}
                    onClick={() => onWorkModeChange(opt.value)}
                    className={`job-form-radio ${active ? 'job-form-radio--active' : ''}`}
                  >
                    {t(opt.i18nKey, { defaultValue: opt.fallback })}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="job-form-row">
            <div className="job-form-field">
              <label className="job-form-label" htmlFor="job-country">
                {t('createJob.country_label', { defaultValue: 'Country' })}{' '}
                <span className="job-form-optional">({t('common.optional', { defaultValue: 'optional' })})</span>
              </label>
              <input
                id="job-country"
                type="text"
                name="country"
                value={form.country}
                onChange={onChange}
                placeholder={t('createJob.country_placeholder', { defaultValue: 'e.g. Romania' })}
                className="job-form-input"
              />
            </div>

            <div className="job-form-field">
              <label className="job-form-label" htmlFor="job-city">
                {t('createJob.city_label', { defaultValue: 'City' })}{' '}
                <span className="job-form-optional">({t('common.optional', { defaultValue: 'optional' })})</span>
              </label>
              <input
                id="job-city"
                type="text"
                name="city"
                value={form.city}
                onChange={onChange}
                placeholder={t('createJob.city_placeholder', { defaultValue: 'e.g. Bucharest' })}
                className="job-form-input"
              />
            </div>
          </div>

          <div className="job-form-row">
            <div className="job-form-field">
              <label className="job-form-label" htmlFor="job-type">
                {t('createJob.job_type_label', { defaultValue: 'Job type' })}
              </label>
              <select
                id="job-type"
                name="job_type"
                value={form.job_type}
                onChange={onChange}
                className="job-form-input"
              >
                {JOB_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t(opt.i18nKey, { defaultValue: opt.fallback })}
                  </option>
                ))}
              </select>
            </div>

            <div className="job-form-field">
              <label className="job-form-label" htmlFor="job-exp">
                {t('createJob.experience_label', { defaultValue: 'Experience level' })}
              </label>
              <select
                id="job-exp"
                name="experience_level"
                value={form.experience_level}
                onChange={onChange}
                className="job-form-input"
              >
                {EXPERIENCE_LEVEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t(opt.i18nKey, { defaultValue: opt.fallback })}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Section 2: Compensation */}
        <div className="job-form-section">
          <h2 className="job-form-section__title">{t('createJob.section_salary', { defaultValue: 'Compensation' })}</h2>
          <div className="job-form-row">
            <div className="job-form-field">
              <label className="job-form-label" htmlFor="job-salary-min">
                {t('createJob.salary_min_label', { defaultValue: 'Minimum salary (RON/month)' })}{' '}
                <span className="job-form-optional">({t('common.optional', { defaultValue: 'optional' })})</span>
              </label>
              <input
                id="job-salary-min"
                type="number"
                min="0"
                name="salary_min"
                value={form.salary_min}
                onChange={onChange}
                placeholder="e.g. 5000"
                className="job-form-input"
              />
            </div>

            <div className="job-form-field">
              <label className="job-form-label" htmlFor="job-salary-max">
                {t('createJob.salary_max_label', { defaultValue: 'Maximum salary (RON/month)' })}{' '}
                <span className="job-form-optional">({t('common.optional', { defaultValue: 'optional' })})</span>
              </label>
              <input
                id="job-salary-max"
                type="number"
                min="0"
                name="salary_max"
                value={form.salary_max}
                onChange={onChange}
                placeholder="e.g. 8500"
                className="job-form-input"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Description */}
        <div className="job-form-section">
          <h2 className="job-form-section__title">{t('createJob.section_details', { defaultValue: 'Job description' })}</h2>

          <div className="job-form-field">
            <label className="job-form-label" htmlFor="job-desc">
              {t('createJob.description_label', { defaultValue: 'Summary' })}{' '}
              <span className="job-form-optional">({t('common.optional', { defaultValue: 'optional' })})</span>
            </label>
            <textarea
              id="job-desc"
              name="description"
              rows={3}
              value={form.description}
              onChange={onChange}
              placeholder={t('createJob.description_placeholder', { defaultValue: 'Brief overview of the role and team...' })}
              className="job-form-textarea"
            />
          </div>

          <div className="job-form-field">
            <label className="job-form-label" htmlFor="job-resp">
              {t('createJob.responsibilities_label', { defaultValue: 'Responsibilities' })}
            </label>
            <textarea
              id="job-resp"
              name="responsibilities"
              required
              rows={4}
              value={form.responsibilities}
              onChange={onChange}
              placeholder={t('createJob.responsibilities_placeholder', { defaultValue: 'List the main responsibilities...' })}
              className="job-form-textarea"
            />
          </div>

          <div className="job-form-field">
            <label className="job-form-label" htmlFor="job-req">
              {t('createJob.requirements_label', { defaultValue: 'Requirements' })}
            </label>
            <textarea
              id="job-req"
              name="requirements"
              required
              rows={4}
              value={form.requirements}
              onChange={onChange}
              placeholder={t('createJob.requirements_placeholder', { defaultValue: 'List required skills and experience...' })}
              className="job-form-textarea"
            />
          </div>

          <div className="job-form-field">
            <label className="job-form-label" htmlFor="job-benefits">
              {t('createJob.benefits_label', { defaultValue: 'Benefits' })}{' '}
              <span className="job-form-optional">({t('common.optional', { defaultValue: 'optional' })})</span>
            </label>
            <textarea
              id="job-benefits"
              name="benefits"
              rows={3}
              value={form.benefits}
              onChange={onChange}
              placeholder={t('createJob.benefits_placeholder', { defaultValue: 'Meal vouchers, private health insurance, flexible hours...' })}
              className="job-form-textarea"
            />
          </div>
        </div>

        <div className="job-form-actions">
          <Link to={cancelTo} className="emp-btn emp-btn--secondary">
            {cancelLabel || t('common.cancel', { defaultValue: 'Cancel' })}
          </Link>
          <button type="submit" disabled={submitting} className="emp-btn emp-btn--primary">
            {submitting
              ? t('common.saving', { defaultValue: 'Saving...' })
              : submitLabel}
          </button>
        </div>
      </form>

      {/* Sticky Card Preview */}
      <aside className="job-form-preview" aria-label={t('createJob.preview_aria', { defaultValue: 'Card preview' })}>
        <div className="job-form-preview__label">{t('createJob.preview_heading', { defaultValue: 'CARD PREVIEW' })}</div>
        <div className="emp-card job-form-preview__card">
          <div className="emp-row__main" style={{ marginBottom: '12px' }}>
            <CompanyAvatar name={previewCompanyName} size="md" />
            <div className="emp-row__text">
              <div className="emp-row__title">
                {form.title.trim() || t('createJob.preview_title_fallback', { defaultValue: 'Job title' })}
              </div>
              <div className="emp-row__meta">
                {previewCompanyName} · {previewLocation}
              </div>
            </div>
          </div>

          <JobMetaChips
            job={{
              work_mode: form.work_mode,
              job_type: form.job_type,
              experience_level: form.experience_level,
            }}
          />

          <div className="job-form-preview__footer">
            <span className="job-form-preview__salary">{previewSalary}</span>
          </div>
        </div>
      </aside>
    </div>
  )
}
