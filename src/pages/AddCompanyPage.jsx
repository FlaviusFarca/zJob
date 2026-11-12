import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { verificaCUI } from '../utils/anafApi'
import EmpLayout from '../components/emp/EmpLayout'
import EmpCard from '../components/emp/EmpCard'
import EmpButton from '../components/emp/EmpButton'
import EmpEmptyState from '../components/emp/EmpEmptyState'
import EmpLoading from '../components/emp/EmpLoading'
import EmpStatusBadge from '../components/emp/EmpStatusBadge'

const DOC_TYPES = [
  'Certificat de Înregistrare',
  'Certificat Constatator',
  'Împuternicire',
  'Altul',
]

const ACCEPTED_EXTENSIONS = '.pdf,.jpg,.jpeg,.png'

export default function AddCompanyPage() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()

  const [step, setStep] = useState(1)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [newCompanyId, setNewCompanyId] = useState('')

  const [cui, setCui] = useState('')
  const [cuiLoading, setCuiLoading] = useState(false)
  const [companyPreview, setCompanyPreview] = useState(null)

  const [docType, setDocType] = useState(DOC_TYPES[0])
  const [file, setFile] = useState(null)

  async function handleCuiLookup(e) {
    e.preventDefault()
    setError('')
    setCompanyPreview(null)

    const cuiCurat = cui.replace(/\D/g, '')
    if (cuiCurat.length < 4) {
      setError('Introdu un CUI valid (minim 4 cifre).')
      return
    }

    setCuiLoading(true)
    try {
      const { data: taken, error: rpcError } = await supabase.rpc(
        'is_cui_taken',
        { p_cui: cuiCurat }
      )
      if (rpcError) throw rpcError
      if (taken) {
        setError('Acest CUI este deja înregistrat pe platformă.')
        return
      }

      const result = await verificaCUI(cuiCurat)
      if (!result) {
        setError('CUI-ul nu a fost găsit în baza de date ANAF.')
        return
      }
      if (!result.activa) {
        setError('Firma asociată acestui CUI este radiată / inactivă.')
        return
      }

      setCompanyPreview(result)
    } catch (err) {
      setError(err.message || 'Eroare la verificarea CUI.')
    } finally {
      setCuiLoading(false)
    }
  }

  function formatFileSize(bytes) {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!file) {
      setError('Te rugăm să încarci un document.')
      return
    }

    setSubmitting(true)
    try {
      const timestamp = Date.now()
      const storagePath = `${user.id}/${timestamp}_${file.name}`

      const { error: uploadError } = await supabase.storage
        .from('company-docs')
        .upload(storagePath, file)

      if (uploadError) throw uploadError

      const { data: urlData } = supabase.storage
        .from('company-docs')
        .getPublicUrl(storagePath)

      const publicUrl = urlData?.publicUrl || ''

      const { data: newCompany, error: companyError } = await supabase
        .from('companies')
        .insert({
          owner_id: profile.id,
          name: companyPreview.denumire,
          cui: companyPreview.cui,
          address: companyPreview.adresa,
          status: 'pending',
        })
        .select()
        .single()

      if (companyError) throw companyError

      const { error: docError } = await supabase
        .from('company_documents')
        .insert({
          company_id: newCompany.id,
          file_name: file.name,
          file_url: publicUrl,
          storage_path: storagePath,
          doc_type: docType,
        })

      if (docError) throw docError

      setSuccess(true)
      setNewCompanyId(newCompany.id)
    } catch (err) {
      setError(err.message || 'Eroare la trimiterea cererii.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleFileChange(e) {
    const selected = e.target.files?.[0] || null
    setFile(selected)
    setError('')
  }

  if (success) {
    return (
      <EmpLayout title="Cerere trimisă!" subtitle="Firma a fost înregistrată cu succes.">
        <EmpEmptyState
          title="Cerere trimisă!"
          description="Firma a fost înregistrată cu succes. Vei fi redirecționat către pagina de status."
          icon="check"
          tone="success"
        />
        <div style={{ marginTop: 20, textAlign: 'center' }}>
          <EmpButton variant="primary" onClick={() => newCompanyId && navigate(`/dashboard/company/${newCompanyId}`)}>Vezi statusul firmei</EmpButton>
        </div>
      </EmpLayout>
    )
  }

  return (
    <EmpLayout title="Adaugă o firmă nouă" subtitle="Verifică CUI-ul și îngrace documentele necesare pentru aprobare.">
      {error && <div className="emp-alert emp-alert--error" role="alert">{error}</div>}

      {/* Step indicators */}
      <div className="emp-steps">
        <div className={`emp-step${step >= 1 ? ' emp-step--done' : ''}`}>
          <span className="emp-step__badge">1</span>
          <span className="emp-step__label">Verificare CUI</span>
        </div>
        <div className="emp-step__divider" />
        <div className={`emp-step${step >= 2 ? ' emp-step--done' : ''}${step === 2 ? ' emp-step--active' : ''}`}>
          <span className="emp-step__badge">2</span>
          <span className="emp-step__label">Încarcă document</span>
        </div>
      </div>

      {/* Step 1 — CUI lookup */}
      {step === 1 && (
        <EmpCard className="emp-add-company-card" style={{ marginTop: 20 }}>
          <form className="emp-add-company__form" onSubmit={handleCuiLookup}>
            <div className="emp-field">
              <label className="emp-field__label" htmlFor="cui-input">
                Codul Unic de Înregistrare (CUI)
              </label>
              <input
                id="cui-input"
                className="emp-field__input"
                type="text"
                placeholder="ex: 12345678"
                value={cui}
                onChange={(e) => {
                  setCui(e.target.value)
                  setCompanyPreview(null)
                  setError('')
                }}
                disabled={cuiLoading}
              />
            </div>

            {!companyPreview && (
              <EmpButton
                variant="primary"
                type="submit"
                disabled={cuiLoading || cui.replace(/\D/g, '').length < 4}
              >
                {cuiLoading ? 'Se verifică...' : 'Verifică CUI'}
              </EmpButton>
            )}

            {companyPreview && (
              <div className="emp-add-company__preview">
                <div className="emp-add-company__preview-info">
                  <div className="emp-add-company__preview-name">{companyPreview.denumire}</div>
                  <div className="emp-add-company__preview-address">{companyPreview.adresa}</div>
                </div>
                <EmpStatusBadge status="verified" size="sm" label="Firmă activă" />
                <EmpButton variant="primary" onClick={() => setStep(2)}>Continuă</EmpButton>
              </div>
            )}
          </form>
        </EmpCard>
      )}

      {/* Step 2 — Upload document */}
      {step === 2 && (
        <EmpCard className="emp-add-company-card" style={{ marginTop: 20 }}>
          <form className="emp-add-company__form" onSubmit={handleSubmit}>
            <div className="emp-add-company__summary">
              <strong>{companyPreview?.denumire}</strong>
              <span>CUI: {companyPreview?.cui}</span>
            </div>

            <div className="emp-field">
              <label className="emp-field__label" htmlFor="doc-type">
                Tipul documentului
              </label>
              <select
                id="doc-type"
                className="emp-field__select"
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
              >
                {DOC_TYPES.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

            <div className="emp-field">
              <label className="emp-field__label" htmlFor="doc-file">
                Încarcă documentul
              </label>
              <div className="emp-upload">
                <input
                  id="doc-file"
                  type="file"
                  accept={ACCEPTED_EXTENSIONS}
                  onChange={handleFileChange}
                  className="emp-upload__input"
                />
                {file && (
                  <div className="emp-upload__file">
                    <span className="emp-upload__file-name">{file.name}</span>
                    <span className="emp-upload__file-size">{formatFileSize(file.size)}</span>
                  </div>
                )}
                <p className="emp-field__hint">Formate acceptate: {ACCEPTED_EXTENSIONS}</p>
              </div>
            </div>

            <div className="emp-add-company__actions">
              <EmpButton variant="ghost" onClick={() => setStep(1)} disabled={submitting}>
                Înapoi
              </EmpButton>
              <EmpButton variant="primary" type="submit" disabled={submitting || !file}>
                {submitting ? 'Se trimite...' : 'Trimite cererea'}
              </EmpButton>
            </div>
          </form>
        </EmpCard>
      )}
    </EmpLayout>
  )
}
