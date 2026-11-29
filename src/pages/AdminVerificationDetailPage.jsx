import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import StatusBadge from '../components/StatusBadge'

export default function AdminVerificationDetailPage() {
  const { id } = useParams()
  const { profile, loading: authLoading } = useAuth()
  const navigate = useNavigate()

  const [company, setCompany] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showReject, setShowReject] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [actionLoading, setActionLoading] = useState(false)
  const [docUrl, setDocUrl] = useState('')

  useEffect(() => {
    if (authLoading || !profile) return
    if (profile.role !== 'admin') {
      setError('Nu ai permisiunea de a accesa această pagină.')
      setLoading(false)
      return
    }
    fetchCompany()
  }, [authLoading, profile, id])

  async function fetchCompany() {
    setLoading(true)
    setError('')
    try {
      const { data, error: fetchError } = await supabase
        .from('companies')
        .select(
          '*, profiles!owner_id(first_name, last_name, email), company_documents(*)'
        )
        .eq('id', id)
        .single()

      if (fetchError) throw fetchError
      setCompany(data)

      /* Get signed URL for the document */
      const docs = data.company_documents || []
      if (docs.length > 0 && docs[0].storage_path) {
        const { data: signedData, error: signedError } = await supabase.storage
          .from('company-docs')
          .createSignedUrl(docs[0].storage_path, 120, { download: true })

        if (!signedError && signedData?.signedUrl) {
          setDocUrl(signedData.signedUrl)
        }
      }
    } catch (err) {
      setError(err.message || 'Eroare la încărcarea datelor.')
    } finally {
      setLoading(false)
    }
  }

  async function handleApprove() {
    setActionLoading(true)
    try {
      const { error } = await supabase
        .from('companies')
        .update({
          status: 'verified',
          verified_by: profile.id,
          verified_at: new Date().toISOString(),
        })
        .eq('id', id)

      if (error) throw error
      navigate('/admin/verifications')
    } catch (err) {
      console.error('Eroare la aprobare:', err.message)
    } finally {
      setActionLoading(false)
    }
  }

  async function handleReject() {
    if (!rejectReason.trim()) return
    setActionLoading(true)
    try {
      const { error } = await supabase
        .from('companies')
        .update({
          status: 'rejected',
          rejection_reason: rejectReason.trim(),
          verified_by: profile.id,
          verified_at: new Date().toISOString(),
        })
        .eq('id', id)

      if (error) throw error
      navigate('/admin/verifications')
    } catch (err) {
      console.error('Eroare la respingere:', err.message)
    } finally {
      setActionLoading(false)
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

  function getTimeElapsed(dateStr) {
    if (!dateStr) return ''
    const created = new Date(dateStr).getTime()
    const now = Date.now()
    const diffMs = now - created
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
    const diffDays = Math.floor(diffHours / 24)

    if (diffDays > 0) return `${diffDays} ${diffDays === 1 ? 'zi' : 'zile'}`
    if (diffHours > 0) return `${diffHours} ${diffHours === 1 ? 'oră' : 'ore'}`
    return 'Mai puțin de o oră'
  }

  if (authLoading || loading) {
    return (
      <div className="admin-detail">
        <div className="admin-detail__loading">Se încarcă...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="admin-layout">
        <Link to="/admin/verifications" className="admin-header__back">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: 'middle', marginRight: '6px' }}><polyline points="15 18 9 12 15 6"/></svg>
          Inapoi la verificari
        </Link>
        <div className="admin-detail__error">{error}</div>
      </div>
    )
  }

  if (!company) return null

  const ownerProfile = company.profiles
  const documents = company.company_documents || []
  const firstDoc = documents[0] || null

  return (
    <div className="admin-layout">
    <div className="admin-detail">
      <Link to="/admin/verifications" className="admin-header__back">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: 'middle', marginRight: '6px' }}><polyline points="15 18 9 12 15 6"/></svg>
        Inapoi la verificari
      </Link>

      {/* ---- Company Card ---- */}
      <div className="admin-detail__card">
        <div className="admin-detail__card-header">
          <h1 className="admin-detail__card-title">{company.name}</h1>
          <StatusBadge status={company.status} />
        </div>

        <div className="admin-detail__card-grid">
          <div className="admin-detail__field">
            <span className="admin-detail__field-label">CUI</span>
            <span className="admin-detail__field-value">{company.cui}</span>
          </div>
          <div className="admin-detail__field">
            <span className="admin-detail__field-label">Adresă</span>
            <span className="admin-detail__field-value">
              {company.address || '—'}
            </span>
          </div>
          <div className="admin-detail__field">
            <span className="admin-detail__field-label">Data înregistrării</span>
            <span className="admin-detail__field-value">
              {formatDate(company.created_at)}
            </span>
          </div>
          <div className="admin-detail__field">
            <span className="admin-detail__field-label">Status</span>
            <span className="admin-detail__field-value">{company.status}</span>
          </div>
        </div>
      </div>

      {/* ---- Owner Info ---- */}
      {ownerProfile && (
        <div className="admin-detail__card">
          <h2 className="admin-detail__section-title">Solicitant</h2>
          <div className="admin-detail__card-grid">
            <div className="admin-detail__field">
              <span className="admin-detail__field-label">Nume</span>
              <span className="admin-detail__field-value">
                {ownerProfile.first_name} {ownerProfile.last_name}
              </span>
            </div>
            <div className="admin-detail__field">
              <span className="admin-detail__field-label">Email</span>
              <span className="admin-detail__field-value">
                {ownerProfile.email || '—'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ---- Document ---- */}
      {firstDoc && (
        <div className="admin-detail__doc">
          <h2 className="admin-detail__section-title">Document atașat</h2>
          <div className="admin-detail__doc-info">
            <span className="admin-detail__doc-type">{firstDoc.doc_type}</span>
            <span className="admin-detail__doc-name">{firstDoc.file_name}</span>
          </div>
          {docUrl && (
            <a
              href={docUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="admin-detail__doc-download"
            >
              Descarcă documentul
            </a>
          )}
        </div>
      )}

      {/* ---- Timeline ---- */}
      <div className="admin-detail__timeline">
        <h2 className="admin-detail__section-title">Cronologie</h2>
        <div className="admin-detail__timeline-track">
          <div className="admin-detail__timeline-node admin-detail__timeline-node--done">
            <span className="admin-detail__timeline-dot" />
            <div className="admin-detail__timeline-info">
              <span className="admin-detail__timeline-label">Creat</span>
              <span className="admin-detail__timeline-date">
                {formatDate(company.created_at)}
              </span>
            </div>
          </div>

          <div className="admin-detail__timeline-elapsed">
            {getTimeElapsed(company.created_at)} de la trimitere
          </div>

          {company.auto_approve_at && (
            <div
              className={`admin-detail__timeline-node ${
                new Date(company.auto_approve_at).getTime() <= Date.now()
                  ? 'admin-detail__timeline-node--urgent'
                  : ''
              }`}
            >
              <span className="admin-detail__timeline-dot" />
              <div className="admin-detail__timeline-info">
                <span className="admin-detail__timeline-label">
                  Termen aprobare automată
                </span>
                <span className="admin-detail__timeline-date">
                  {formatDate(company.auto_approve_at)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ---- Actions ---- */}
      {company.status === 'pending' && (
        <div className="admin-detail__actions">
          <button
            className="admin-detail__btn admin-detail__btn--approve"
            onClick={handleApprove}
            disabled={actionLoading}
          >
            {actionLoading ? 'Se procesează...' : 'Aprobă firma'}
          </button>

          {!showReject ? (
            <button
              className="admin-detail__btn admin-detail__btn--reject"
              onClick={() => setShowReject(true)}
              disabled={actionLoading}
            >
              Respinge
            </button>
          ) : (
            <div className="admin-detail__reject-form">
              <textarea
                className="admin-detail__reject-textarea"
                placeholder="Motivul respingerii..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={4}
              />
              <div className="admin-detail__reject-btns">
                <button
                  className="admin-detail__btn admin-detail__btn--reject-confirm"
                  onClick={handleReject}
                  disabled={actionLoading || !rejectReason.trim()}
                >
                  Confirmă respingerea
                </button>
                <button
                  className="admin-detail__btn admin-detail__btn--cancel"
                  onClick={() => {
                    setShowReject(false)
                    setRejectReason('')
                  }}
                >
                  Anulează
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
    </div>
  )
}
