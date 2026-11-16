import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'

export default function CompaniesPage() {
  const { profile } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [companies, setCompanies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!profile?.id) return
    let isMounted = true

    async function fetchCompanies() {
      setLoading(true)
      try {
        const { data, error: fetchError } = await supabase
          .from('companies')
          .select('id, name, cui, address, status, website, description, created_at')
          .eq('owner_id', profile.id)
          .order('created_at', { ascending: false })

        if (fetchError) throw fetchError
        if (isMounted) setCompanies(data || [])
      } catch (err) {
        if (isMounted) setError(err.message || t('companies.err_load'))
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    fetchCompanies()
    return () => { isMounted = false }
  }, [profile?.id, t])

  const formatDate = (dateStr) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString('ro-RO', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const statusMeta = (status) => {
    if (status === 'verified' || status === 'approved') {
      return { label: t('companies.status_verified'), bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' }
    }
    if (status === 'rejected') {
      return { label: t('companies.status_rejected'), bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' }
    }
    return { label: t('companies.status_pending'), bg: '#fffbeb', color: '#b45309', border: '#fde68a' }
  }

  return (
    <div style={{ maxWidth: '1040px', margin: '0 auto', padding: '32px 24px 64px' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.625rem', fontWeight: 700, color: '#111827', margin: 0, letterSpacing: '-0.02em' }}>
            {t('companies.title')}
          </h1>
          <p style={{ fontSize: '0.9rem', color: '#6b7280', margin: '4px 0 0' }}>
            {t('companies.subtitle')}
          </p>
        </div>

        <Link
          to="/dashboard/company/new"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: '#059669',
            color: '#ffffff',
            fontWeight: 600,
            fontSize: '0.875rem',
            padding: '10px 18px',
            borderRadius: '8px',
            textDecoration: 'none',
            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
          }}
        >
          <span>+</span>
          <span>{t('companies.add_company')}</span>
        </Link>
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

      <div
        style={{
          backgroundColor: '#ffffff',
          border: '1px solid #e5e7eb',
          borderRadius: '10px',
          overflow: 'hidden',
        }}
      >
        {loading ? (
          <div style={{ padding: '48px 24px', textAlign: 'center', color: '#6b7280', fontSize: '0.9rem' }}>
            {t('companies.loading')}
          </div>
        ) : companies.length === 0 ? (
          <div style={{ padding: '56px 24px', textAlign: 'center' }}>
            <p style={{ fontSize: '1rem', fontWeight: 600, color: '#111827', margin: '0 0 6px' }}>
              {t('companies.empty_title')}
            </p>
            <p style={{ fontSize: '0.875rem', color: '#6b7280', margin: '0 0 20px' }}>
              {t('companies.empty_desc')}
            </p>
            <Link
              to="/dashboard/company/new"
              style={{
                display: 'inline-block',
                backgroundColor: '#059669',
                color: '#ffffff',
                fontWeight: 600,
                fontSize: '0.875rem',
                padding: '9px 16px',
                borderRadius: '8px',
                textDecoration: 'none',
              }}
            >
              + {t('companies.add_company')}
            </Link>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: '#f9fafb' }}>
                  <th style={thStyle}>{t('companies.col_name')}</th>
                  <th style={thStyle}>{t('companies.col_cui')}</th>
                  <th style={thStyle}>{t('companies.col_address')}</th>
                  <th style={thStyle}>{t('companies.col_status')}</th>
                  <th style={thStyle}>{t('companies.col_created')}</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>{t('companies.col_actions')}</th>
                </tr>
              </thead>
              <tbody>
                {companies.map((company, idx) => {
                  const badge = statusMeta(company.status)
                  return (
                    <tr
                      key={company.id}
                      style={{
                        borderBottom: idx === companies.length - 1 ? 'none' : '1px solid #f3f4f6',
                      }}
                    >
                      <td style={tdStyle}>
                        <Link
                          to={`/dashboard/company/${company.id}`}
                          style={{
                            fontWeight: 600,
                            fontSize: '0.9rem',
                            color: '#111827',
                            textDecoration: 'none',
                          }}
                        >
                          {company.name}
                        </Link>
                        {company.description && (
                          <div style={{ fontSize: '0.8rem', color: '#6b7280', marginTop: '2px' }}>
                            {company.description}
                          </div>
                        )}
                      </td>

                      <td style={{ ...tdStyle, fontSize: '0.875rem', color: '#374151' }}>
                        {company.cui}
                      </td>

                      <td style={{ ...tdStyle, fontSize: '0.875rem', color: '#6b7280' }}>
                        {company.address || '—'}
                      </td>

                      <td style={tdStyle}>
                        <span
                          style={{
                            display: 'inline-block',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            padding: '3px 9px',
                            borderRadius: '999px',
                            backgroundColor: badge.bg,
                            color: badge.color,
                            border: `1px solid ${badge.border}`,
                          }}
                        >
                          {badge.label}
                        </span>
                      </td>

                      <td style={{ ...tdStyle, fontSize: '0.8125rem', color: '#6b7280', whiteSpace: 'nowrap' }}>
                        {formatDate(company.created_at)}
                      </td>

                      <td style={{ ...tdStyle, textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                          {(company.status === 'verified' || company.status === 'approved') && (
                            <Link
                              to={`/dashboard/company/${company.id}`}
                              style={secondaryBtnStyle}
                            >
                              {t('companies.view')}
                            </Link>
                          )}
                          {company.status !== 'verified' && company.status !== 'approved' && (
                            <Link
                              to={`/dashboard/company/${company.id}`}
                              style={secondaryBtnStyle}
                            >
                              {t('companies.check_status')}
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

const thStyle = {
  padding: '11px 16px',
  fontSize: '0.75rem',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: '#6b7280',
}

const tdStyle = {
  padding: '14px 16px',
  verticalAlign: 'middle',
}

const secondaryBtnStyle = {
  display: 'inline-block',
  padding: '6px 11px',
  fontSize: '0.8125rem',
  fontWeight: 600,
  color: '#111827',
  backgroundColor: '#ffffff',
  border: '1px solid #d1d5db',
  borderRadius: '6px',
  textDecoration: 'none',
  cursor: 'pointer',
}