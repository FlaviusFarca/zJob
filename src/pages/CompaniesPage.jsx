import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import CompanyAvatar from '../components/CompanyAvatar'
import CompanyStatusBadge from '../components/CompanyStatusBadge'
import './employer.css'

export default function CompaniesPage() {
  const { profile } = useAuth()
  const { t, i18n } = useTranslation()
  const isEn = i18n.resolvedLanguage?.startsWith('en')
  const locale = isEn ? 'en-GB' : 'ro-RO'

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
    return new Date(dateStr).toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  return (
    <div className="emp-page emp-page--narrow">
      <div className="emp-header">
        <div>
          <h1 className="emp-title">{t('companies.title')}</h1>
          <p className="emp-subtitle">{t('companies.subtitle')}</p>
        </div>

        <Link to="/dashboard/company/new" className="emp-btn emp-btn--primary">
          <span aria-hidden="true">+</span>
          <span>{t('companies.add_company')}</span>
        </Link>
      </div>

      {error && (
        <div role="alert" className="emp-alert emp-alert--error">
          {error}
        </div>
      )}

      <div className="emp-card">
        {loading ? (
          <div className="emp-empty">{t('companies.loading', { defaultValue: 'Loading...' })}</div>
        ) : companies.length === 0 ? (
          <div className="emp-empty">
            <h2 className="emp-empty__title">{t('companies.empty_title')}</h2>
            <p className="emp-empty__desc">{t('companies.empty_desc')}</p>
            <Link to="/dashboard/company/new" className="emp-btn emp-btn--primary">
              + {t('companies.add_company')}
            </Link>
          </div>
        ) : (
          <div className="emp-table-wrap">
            <table className="emp-table">
              <thead>
                <tr>
                  <th>{t('companies.col_company', { defaultValue: 'Company' })}</th>
                  <th>{t('companies.col_cui', { defaultValue: 'Tax ID' })}</th>
                  <th>{t('companies.col_status', { defaultValue: 'Status' })}</th>
                  <th>{t('companies.col_created', { defaultValue: 'Added' })}</th>
                  <th style={{ textAlign: 'right' }}>{t('companies.col_actions', { defaultValue: 'Actions' })}</th>
                </tr>
              </thead>
              <tbody>
                {companies.map((company) => (
                  <tr key={company.id}>
                    <td>
                      <div className="emp-row__main">
                        <CompanyAvatar name={company.name} size="sm" />
                        <div className="emp-row__text">
                          <div className="emp-row__title">{company.name}</div>
                          {company.address && <div className="emp-row__meta">{company.address}</div>}
                        </div>
                      </div>
                    </td>
                    <td>{company.cui || '—'}</td>
                    <td>
                      <CompanyStatusBadge status={company.status} />
                    </td>
                    <td>{formatDate(company.created_at)}</td>
                    <td>
                      <div className="emp-table__actions">
                        <Link
                          to={`/dashboard/company/${company.id}`}
                          className="emp-btn emp-btn--secondary emp-btn--sm"
                        >
                          {t('companies.view_details', { defaultValue: 'Details' })}
                        </Link>
                        {(company.status === 'verified' || company.status === 'approved') && (
                          <Link
                            to="/new"
                            className="emp-btn emp-btn--primary emp-btn--sm"
                          >
                            {t('companies.post_job', { defaultValue: 'Post job' })}
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
