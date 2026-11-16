import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'

export default function AddCompanyPage() {
  const { profile } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const [form, setForm] = useState({
    name: '',
    cui: '',
    address: '',
    website: '',
    description: '',
  })

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const normalizeCui = (raw) => raw.trim().toUpperCase().replace(/^RO\s*/i, '').replace(/\s+/g, '')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const cleanName = form.name.trim()
    const cleanCui = normalizeCui(form.cui)

    if (!cleanName) {
      setError(t('addCompany.err_name_required'))
      return
    }

    if (!/^\d{2,10}$/.test(cleanCui)) {
      setError(t('addCompany.err_cui_invalid'))
      return
    }

    setSubmitting(true)
    try {
      const { error: insertError } = await supabase
        .from('companies')
        .insert({
          owner_id: profile.id,
          name: cleanName,
          cui: cleanCui,
          address: form.address.trim() || null,
          website: form.website.trim() || null,
          description: form.description.trim() || null,
          status: 'verified',
        })

      if (insertError) {
        if (insertError.code === '23505') {
          throw new Error(t('addCompany.err_cui_exists'))
        }
        throw insertError
      }

      navigate('/new')
    } catch (err) {
      setError(err.message || t('addCompany.err_submit'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={{ maxWidth: '620px', margin: '0 auto', padding: '36px 24px 72px' }}>
      <div style={{ marginBottom: '20px' }}>
        <Link to="/dashboard/companies" style={{ fontSize: '0.85rem', color: '#6b7280', textDecoration: 'none' }}>
          ← {t('addCompany.back_to_companies')}
        </Link>
        <h1 style={{ fontSize: '1.625rem', fontWeight: 700, color: '#111827', margin: '8px 0 4px', letterSpacing: '-0.02em' }}>
          {t('addCompany.title')}
        </h1>
        <p style={{ fontSize: '0.9rem', color: '#6b7280', margin: 0 }}>
          {t('addCompany.subtitle')}
        </p>
      </div>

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

      <form
        onSubmit={handleSubmit}
        style={{
          backgroundColor: '#ffffff',
          border: '1px solid #e5e7eb',
          borderRadius: '10px',
          padding: '28px',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
        }}
      >
        <div>
          <label style={labelStyle} htmlFor="company-name">
            {t('addCompany.name_label')}
          </label>
          <input
            id="company-name"
            type="text"
            name="name"
            value={form.name}
            onChange={handleChange}
            required
            placeholder={t('addCompany.name_placeholder')}
            style={inputStyle}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
          <div>
            <label style={labelStyle} htmlFor="company-cui">
              {t('addCompany.cui_label')}
            </label>
            <input
              id="company-cui"
              type="text"
              name="cui"
              value={form.cui}
              onChange={handleChange}
              required
              placeholder="ex: RO12345678"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle} htmlFor="company-address">
              {t('addCompany.city_address_label')}
            </label>
            <input
              id="company-address"
              type="text"
              name="address"
              value={form.address}
              onChange={handleChange}
              required
              placeholder={t('addCompany.city_address_placeholder')}
              style={inputStyle}
            />
          </div>
        </div>

        <div>
          <label style={labelStyle} htmlFor="company-website">
            {t('addCompany.website_label')}{' '}
            <span style={{ fontWeight: 400, color: '#9ca3af' }}>({t('createJob.optional')})</span>
          </label>
          <input
            id="company-website"
            type="url"
            name="website"
            value={form.website}
            onChange={handleChange}
            placeholder="https://compania-ta.ro"
            style={inputStyle}
          />
        </div>

        <div>
          <label style={labelStyle} htmlFor="company-description">
            {t('addCompany.description_label')}{' '}
            <span style={{ fontWeight: 400, color: '#9ca3af' }}>({t('createJob.optional')})</span>
          </label>
          <textarea
            id="company-description"
            name="description"
            value={form.description}
            onChange={handleChange}
            rows={3}
            placeholder={t('addCompany.description_placeholder')}
            style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.5 }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '6px' }}>
          <Link
            to="/dashboard/companies"
            style={{
              padding: '9px 16px',
              fontSize: '0.875rem',
              fontWeight: 600,
              color: '#374151',
              backgroundColor: '#ffffff',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              textDecoration: 'none',
            }}
          >
            {t('addCompany.cancel')}
          </Link>
          <button
            type="submit"
            disabled={submitting}
            style={{
              padding: '9px 18px',
              fontSize: '0.875rem',
              fontWeight: 600,
              color: '#ffffff',
              backgroundColor: '#059669',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
            }}
          >
            {submitting ? t('addCompany.submitting') : t('addCompany.submit')}
          </button>
        </div>
      </form>
    </div>
  )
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