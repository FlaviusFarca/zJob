import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import StatusBadge from '../components/StatusBadge'

const TABS = [
  { key: 'pending', label: 'În așteptare' },
  { key: 'all', label: 'Toate' },
]

const ONE_DAY_MS = 24 * 60 * 60 * 1000

export default function AdminVerificationsPage() {
  const { profile, loading: authLoading } = useAuth()

  const [companies, setCompanies] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('pending')
  const [rejectingId, setRejectingId] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [actionLoading, setActionLoading] = useState(false)

  useEffect(() => {
    if (authLoading || profile?.role !== 'admin') return
    fetchCompanies()
  }, [authLoading, profile])

  async function fetchCompanies() {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('companies')
        .select(
          '*, profiles!owner_id(first_name, last_name, role), company_documents(file_name, doc_type)'
        )
        .order('created_at', { ascending: true })

      if (error) throw error
      setCompanies(data || [])
    } catch (err) {
      console.error('Eroare la încărcarea firmelor:', err.message)
    } finally {
      setLoading(false)
    }
  }

  /* ---- Urgency helpers ---- */
  function getUrgency(company) {
    if (!company.auto_approve_at) return 'normal'
    const deadline = new Date(company.auto_approve_at).getTime()
    const now = Date.now()
    if (now >= deadline) return 'urgent'
    if (deadline - now <= ONE_DAY_MS) return 'warning'
    return 'normal'
  }

  /* ---- Actions ---- */
  async function handleApprove(companyId) {
    setActionLoading(true)
    try {
      const { error } = await supabase
        .from('companies')
        .update({
          status: 'verified',
          verified_by: profile.id,
          verified_at: new Date().toISOString(),
        })
        .eq('id', companyId)

      if (error) throw error
      await fetchCompanies()
    } catch (err) {
      console.error('Eroare la aprobare:', err.message)
    } finally {
      setActionLoading(false)
    }
  }

  async function handleReject(companyId) {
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
        .eq('id', companyId)

      if (error) throw error
      setRejectingId(null)
      setRejectReason('')
      await fetchCompanies()
    } catch (err) {
      console.error('Eroare la respingere:', err.message)
    } finally {
      setActionLoading(false)
    }
  }

  /* ---- Filtering & sorting ---- */
  const filtered =
    activeTab === 'pending'
      ? companies.filter((c) => c.status === 'pending')
      : companies

  /* Sort urgent rows first */
  const sorted = [...filtered].sort((a, b) => {
    const urgencyOrder = { urgent: 0, warning: 1, normal: 2 }
    return (urgencyOrder[getUrgency(a)] || 2) - (urgencyOrder[getUrgency(b)] || 2)
  })

  function formatDate(dateStr) {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString('ro-RO', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  function getOwnerName(company) {
    const p = company.profiles
    if (!p) return '—'
    return `${p.first_name || ''} ${p.last_name || ''}`.trim() || '—'
  }

  function getDocInfo(company) {
    const docs = company.company_documents
    if (!docs || docs.length === 0) return { name: '—', type: '—' }
    return {
      name: docs[0].file_name || '—',
      type: docs[0].doc_type || '—',
    }
  }

  if (authLoading || loading) {
    return (
      <div className="admin-layout">
        <div className="admin-loading">Se încarcă...</div>
      </div>
    )
  }

  if (profile?.role !== 'admin') {
    return (
      <div className="admin-layout">
        <div className="admin-error">
          Nu ai permisiunea de a accesa această pagină.
        </div>
      </div>
    )
  }

  return (
    <div className="admin-layout">
      <header className="admin-header">
        <Link to="/dashboard" className="admin-header__back">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: 'middle', marginRight: '6px' }}><polyline points="15 18 9 12 15 6"/></svg>
          Inapoi la Dashboard
        </Link>
        <h1 className="admin-header__title">Verificări firme</h1>
      </header>

      {/* Tabs */}
      <div className="admin-tabs">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            className={`admin-tabs__tab ${
              activeTab === tab.key ? 'admin-tabs__tab--active' : ''
            }`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
            {tab.key === 'pending' && (
              <span className="admin-tabs__count">
                {companies.filter((c) => c.status === 'pending').length}
              </span>
            )}
          </button>
        ))}
      </div>

      {sorted.length === 0 ? (
        <div className="admin-empty">
          <p className="admin-empty__text">
            {activeTab === 'pending'
              ? 'Nu există cereri în așteptare.'
              : 'Nu există cereri înregistrate.'}
          </p>
        </div>
      ) : (
        <div className="admin-table">
          {/* Table header */}
          <div className="admin-table__header">
            <span className="admin-table__col admin-table__col--company">
              Firmă
            </span>
            <span className="admin-table__col admin-table__col--owner">
              Solicitant
            </span>
            <span className="admin-table__col admin-table__col--doc">
              Document
            </span>
            <span className="admin-table__col admin-table__col--date">
              Data cererii
            </span>
            <span className="admin-table__col admin-table__col--status">
              Status
            </span>
            <span className="admin-table__col admin-table__col--actions">
              Acțiuni
            </span>
          </div>

          {/* Rows */}
          {sorted.map((company) => {
            const urgency = getUrgency(company)
            const doc = getDocInfo(company)
            const isRejecting = rejectingId === company.id

            let rowClass = 'admin-row'
            if (urgency === 'urgent') rowClass += ' admin-row--urgent'
            else if (urgency === 'warning') rowClass += ' admin-row--warning'

            return (
              <div key={company.id} className={rowClass}>
                <div className="admin-row__main">
                  <span className="admin-table__col admin-table__col--company">
                    <Link
                      to={`/admin/verifications/${company.id}`}
                      className="admin-row__company-link"
                    >
                      <strong>{company.name}</strong>
                    </Link>
                    <span className="admin-row__cui">CUI: {company.cui}</span>
                  </span>

                  <span className="admin-table__col admin-table__col--owner">
                    {getOwnerName(company)}
                  </span>

                  <span className="admin-table__col admin-table__col--doc">
                    <span className="admin-row__doc-type">{doc.type}</span>
                    <span className="admin-row__doc-name">{doc.name}</span>
                  </span>

                  <span className="admin-table__col admin-table__col--date">
                    {formatDate(company.created_at)}
                  </span>

                  <span className="admin-table__col admin-table__col--status">
                    <StatusBadge status={company.status} />
                  </span>

                  <span className="admin-table__col admin-table__col--actions">
                    {company.status === 'pending' && (
                      <div className="admin-actions">
                        <button
                          className="admin-actions__btn admin-actions__btn--approve"
                          onClick={() => handleApprove(company.id)}
                          disabled={actionLoading}
                          title="Aprobă"
                        >
                          Aprobă
                        </button>
                        <button
                          className="admin-actions__btn admin-actions__btn--reject"
                          onClick={() =>
                            setRejectingId(
                              isRejecting ? null : company.id
                            )
                          }
                          disabled={actionLoading}
                          title="Respinge"
                        >
                          Respinge
                        </button>
                      </div>
                    )}
                  </span>
                </div>

                {/* Inline reject textarea */}
                {isRejecting && (
                  <div className="admin-row__reject-form">
                    <textarea
                      className="admin-row__reject-textarea"
                      placeholder="Motivul respingerii..."
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      rows={3}
                    />
                    <div className="admin-row__reject-actions">
                      <button
                        className="admin-actions__btn admin-actions__btn--reject-confirm"
                        onClick={() => handleReject(company.id)}
                        disabled={actionLoading || !rejectReason.trim()}
                      >
                        Confirmă respingerea
                      </button>
                      <button
                        className="admin-actions__btn admin-actions__btn--cancel"
                        onClick={() => {
                          setRejectingId(null)
                          setRejectReason('')
                        }}
                      >
                        Anulează
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
