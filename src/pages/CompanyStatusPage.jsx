import { useEffect, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import EmpLayout from '../components/emp/EmpLayout'
import EmpCard from '../components/emp/EmpCard'
import EmpEmptyState from '../components/emp/EmpEmptyState'
import EmpLoading from '../components/emp/EmpLoading'
import EmpStatusBadge from '../components/emp/EmpStatusBadge'
import EmpButton from '../components/emp/EmpButton'

export default function CompanyStatusPage() {
  const { id } = useParams()
  const { user, profile, loading: authLoading } = useAuth()
  const navigate = useNavigate()

  const [company, setCompany] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (authLoading || !profile) return
    fetchCompany()
  }, [authLoading, profile, id])

  async function fetchCompany() {
    setLoading(true)
    setError('')
    try {
      const { data, error: fetchError } = await supabase
        .from('companies')
        .select('*, company_documents(*)')
        .eq('id', id)
        .single()

      if (fetchError) throw fetchError

      /* Verify ownership or admin */
      if (data.owner_id !== profile.id && profile.role !== 'admin') {
        setError('Nu ai permisiunea să vizualizezi această firmă.')
        return
      }

      setCompany(data)
    } catch (err) {
      setError(err.message || 'Eroare la încărcarea datelor firmei.')
    } finally {
      setLoading(false)
    }
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString('ro-RO', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  if (authLoading || loading) {
    return (
      <EmpLayout title="Verificare firmă" subtitle="Se încarcă datele firmei...">
        <EmpLoading message="Se încarcă..." full />
      </EmpLayout>
    )
  }

  if (error) {
    return (
      <EmpLayout title="Eroare" subtitle="Nu s-au putut încărca datele.">
        <EmpCard className="emp-status-error-card">
          <EmpEmptyState
            title="Eroare"
            description={error}
            actionLabel="Înapoi la Dashboard"
            actionTo="/dashboard"
            icon="alert"
            tone="warn"
          />
        </EmpCard>
      </EmpLayout>
    )
  }

  if (!company) return null

  const documents = company.company_documents || []
  const firstDoc = documents[0] || null

  return (
    <EmpLayout title={company.name} subtitle="Starea verificării și detaliile firmei">
      <EmpCard className="emp-company-status-card" style={{ maxWidth: 720, margin: '0 auto' }}>

        {/* Header */}
        <div className="emp-status__header">
          <h2 className="emp-status__title">{company.name}</h2>
          <EmpStatusBadge status={company.status} size="md" />
        </div>

        {/* Company info */}
        <EmpCard className="emp-status__info-card" style={{ marginTop: 16 }}>
          <div className="emp-info__rows">
            <div className="emp-info__row">
              <span className="emp-info__label">CUI</span>
              <span className="emp-info__value">{company.cui}</span>
            </div>
            <div className="emp-info__row">
              <span className="emp-info__label">Adresă</span>
              <span className="emp-info__value">{company.address || '—'}</span>
            </div>
            <div className="emp-info__row">
              <span className="emp-info__label">Data înregistrării</span>
              <span className="emp-info__value">{formatDate(company.created_at)}</span>
            </div>
          </div>
        </EmpCard>

        {/* Document */}
        {firstDoc && (
          <EmpCard className="emp-status__doc-card" style={{ marginTop: 16 }}>
            <div className="emp-doc">
              <h3 className="emp-doc__title">Document atașat</h3>
              <div className="emp-doc__info">
                <span className="emp-doc__name">{firstDoc.file_name}</span>
                <span className="emp-doc__type">{firstDoc.doc_type}</span>
              </div>
            </div>
          </EmpCard>
        )}

        {/* PENDING — timeline */}
        {company.status === 'pending' && (
          <div className="emp-timeline">
            <h3 className="emp-timeline__title">Progresul verificării</h3>
            <div className="emp-timeline__steps">
              <div className="emp-timeline__step emp-timeline__step--done">
                <span className="emp-timeline__dot" />
                <div className="emp-timeline__content">
                  <span className="emp-timeline__label">Cerere trimisă</span>
                  <span className="emp-timeline__date">{formatDate(company.created_at)}</span>
                </div>
              </div>
              <div className="emp-timeline__connector" />
              <div className="emp-timeline__step emp-timeline__step--active">
                <span className="emp-timeline__dot" />
                <div className="emp-timeline__content">
                  <span className="emp-timeline__label">În curs de verificare</span>
                  <span className="emp-timeline__date">Echipa noastră analizează documentele.</span>
                </div>
              </div>
              <div className="emp-timeline__connector" />
              <div className="emp-timeline__step">
                <span className="emp-timeline__dot" />
                <div className="emp-timeline__content">
                  <span className="emp-timeline__label">Aprobare automată</span>
                  {company.auto_approve_at && (
                    <span className="emp-timeline__date">{formatDate(company.auto_approve_at)}</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VERIFIED — success */}
        {company.status === 'verified' && (
          <EmpCard className="emp-status__success-card" style={{ marginTop: 16 }}>
            <div className="emp-success">
              <span className="emp-success__icon">✓</span>
              <h3 className="emp-success__title">Firma a fost verificată!</h3>
              <p className="emp-success__text">
                Poți acum să publici anunțuri de angajare folosind această firmă.
              </p>
              <div className="emp-success__actions" style={{ marginTop: 14 }}>
                <EmpButton variant="primary" onClick={() => navigate('/dashboard/jobs/new')}>
                  Creează un anunț de angajare
                </EmpButton>
              </div>
            </div>
          </EmpCard>
        )}

        {/* REJECTED — resubmit */}
        {company.status === 'rejected' && (
          <EmpCard className="emp-status__rejected-card" style={{ marginTop: 16 }}>
            <div className="emp-rejected">
              <h3 className="emp-rejected__title">Cererea a fost respinsă</h3>
              {company.rejection_reason && (
                <p className="emp-rejected__reason">
                  <strong>Motiv:</strong> {company.rejection_reason}
                </p>
              )}
              <div className="emp-rejected__actions" style={{ marginTop: 14 }}>
                <EmpButton variant="primary" onClick={() => navigate('/dashboard/company/new')}>
                  Retrimite cererea
                </EmpButton>
              </div>
            </div>
          </EmpCard>
        )}

      </EmpCard>
    </EmpLayout>
  )
}
