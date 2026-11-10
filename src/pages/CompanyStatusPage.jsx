import { useEffect, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import StatusBadge from '../components/StatusBadge'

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
      <div className="company-status">
        <div className="company-status__loading">Se încarcă...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="company-status">
        <Link to="/dashboard" className="company-status__back">
          Înapoi la Dashboard
        </Link>
        <div className="company-status__error">{error}</div>
      </div>
    )
  }

  if (!company) return null

  const documents = company.company_documents || []
  const firstDoc = documents[0] || null

  return (
    <div className="company-status">
      <Link to="/dashboard" className="company-status__back">
        Înapoi la Dashboard
      </Link>

      {/* ---- Header ---- */}
      <div className="company-status__header">
        <h1 className="company-status__title">{company.name}</h1>
        <StatusBadge status={company.status} />
      </div>

      {/* ---- Company info ---- */}
      <div className="company-status__info">
        <div className="company-status__info-row">
          <span className="company-status__info-label">CUI</span>
          <span className="company-status__info-value">{company.cui}</span>
        </div>
        <div className="company-status__info-row">
          <span className="company-status__info-label">Adresă</span>
          <span className="company-status__info-value">
            {company.address || '—'}
          </span>
        </div>
        <div className="company-status__info-row">
          <span className="company-status__info-label">Data înregistrării</span>
          <span className="company-status__info-value">
            {formatDate(company.created_at)}
          </span>
        </div>
      </div>

      {/* ---- Document ---- */}
      {firstDoc && (
        <div className="company-status__doc">
          <h3 className="company-status__doc-title">Document atașat</h3>
          <div className="company-status__doc-info">
            <span className="company-status__doc-name">
              {firstDoc.file_name}
            </span>
            <span className="company-status__doc-type">
              {firstDoc.doc_type}
            </span>
          </div>
        </div>
      )}

      {/* ---- Status-specific sections ---- */}

      {/* PENDING */}
      {company.status === 'pending' && (
        <div className="company-status__timeline">
          <h3 className="company-status__timeline-title">
            Progresul verificării
          </h3>
          <div className="company-status__timeline-steps">
            <div className="company-status__timeline-step company-status__timeline-step--done">
              <span className="company-status__timeline-dot" />
              <div className="company-status__timeline-content">
                <span className="company-status__timeline-label">
                  Cerere trimisă
                </span>
                <span className="company-status__timeline-date">
                  {formatDate(company.created_at)}
                </span>
              </div>
            </div>

            <div className="company-status__timeline-connector" />

            <div className="company-status__timeline-step company-status__timeline-step--active">
              <span className="company-status__timeline-dot" />
              <div className="company-status__timeline-content">
                <span className="company-status__timeline-label">
                  În curs de verificare
                </span>
                <span className="company-status__timeline-date">
                  Echipa noastră analizează documentele.
                </span>
              </div>
            </div>

            <div className="company-status__timeline-connector" />

            <div className="company-status__timeline-step">
              <span className="company-status__timeline-dot" />
              <div className="company-status__timeline-content">
                <span className="company-status__timeline-label">
                  Aprobare automată
                </span>
                {company.auto_approve_at && (
                  <span className="company-status__timeline-date">
                    {formatDate(company.auto_approve_at)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VERIFIED */}
      {company.status === 'verified' && (
        <div className="company-status__success">
          <span className="company-status__success-icon"></span>
          <h3 className="company-status__success-title">
            Firma a fost verificată!
          </h3>
          <p className="company-status__success-text">
            Poți acum să publici anunțuri de angajare folosind această firmă.
          </p>
        </div>
      )}

      {/* REJECTED */}
      {company.status === 'rejected' && (
        <div className="company-status__rejected">
          <div className="company-status__rejected-box">
            <h3 className="company-status__rejected-title">
              Cererea a fost respinsă
            </h3>
            {company.rejection_reason && (
              <p className="company-status__rejected-reason">
                <strong>Motiv:</strong> {company.rejection_reason}
              </p>
            )}
          </div>
          <Link
            to="/dashboard/company/new"
            className="company-status__resubmit-btn"
          >
            Retrimite cererea
          </Link>
        </div>
      )}
    </div>
  )
}
