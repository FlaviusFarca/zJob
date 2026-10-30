import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { verificaCUI } from '../utils/anafApi'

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

  /* ---- shared ---- */
  const [step, setStep] = useState(1)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  /* ---- step 1 ---- */
  const [cui, setCui] = useState('')
  const [cuiLoading, setCuiLoading] = useState(false)
  const [companyPreview, setCompanyPreview] = useState(null)

  /* ---- step 2 ---- */
  const [docType, setDocType] = useState(DOC_TYPES[0])
  const [file, setFile] = useState(null)

  /* ==========================================================
     Step 1 — CUI lookup
     ========================================================== */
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
      /* check if CUI is already taken */
      const { data: taken, error: rpcError } = await supabase.rpc(
        'is_cui_taken',
        { p_cui: cuiCurat }
      )
      if (rpcError) throw rpcError
      if (taken) {
        setError('Acest CUI este deja înregistrat pe platformă.')
        return
      }

      /* ANAF lookup */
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

  /* ==========================================================
     Step 2 — Submit
     ========================================================== */
  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!file) {
      setError('Te rugăm să încarci un document.')
      return
    }

    setSubmitting(true)
    try {
      /* 1. Upload file to Supabase Storage */
      const timestamp = Date.now()
      const storagePath = `${user.id}/${timestamp}_${file.name}`

      const { error: uploadError } = await supabase.storage
        .from('company-docs')
        .upload(storagePath, file)

      if (uploadError) throw uploadError

      /* 2. Get public URL */
      const { data: urlData } = supabase.storage
        .from('company-docs')
        .getPublicUrl(storagePath)

      const publicUrl = urlData?.publicUrl || ''

      /* 3. Insert company */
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

      /* 4. Insert document */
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

      /* 5. Success — redirect */
      setSuccess(true)
      setTimeout(() => {
        navigate(`/dashboard/company/${newCompany.id}`)
      }, 1500)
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

  function formatFileSize(bytes) {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  /* ==========================================================
     Render
     ========================================================== */
  if (success) {
    return (
      <div className="add-company">
        <div className="add-company__success">
          <span className="add-company__success-icon"></span>
          <h2 className="add-company__success-title">Cerere trimisă!</h2>
          <p className="add-company__success-text">
            Firma a fost înregistrată cu succes. Vei fi redirecționat
            către pagina de status.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="add-company">
      <Link to="/dashboard" className="add-company__back">
        Înapoi la Dashboard
      </Link>

      <h1 className="add-company__title">Adaugă o firmă nouă</h1>

      {/* Step indicators */}
      <div className="add-company__steps">
        <div
          className={`add-company__step-indicator ${
            step >= 1 ? 'add-company__step-indicator--active' : ''
          }`}
        >
          <span className="add-company__step-number">1</span>
          <span className="add-company__step-label">Verificare CUI</span>
        </div>
        <div className="add-company__step-divider" />
        <div
          className={`add-company__step-indicator ${
            step >= 2 ? 'add-company__step-indicator--active' : ''
          }`}
        >
          <span className="add-company__step-number">2</span>
          <span className="add-company__step-label">Încarcă document</span>
        </div>
      </div>

      {error && <div className="add-company__error">{error}</div>}

      {/* ---- Step 1 ---- */}
      {step === 1 && (
        <form className="add-company__form" onSubmit={handleCuiLookup}>
          <label className="add-company__label" htmlFor="cui-input">
            Codul Unic de Înregistrare (CUI)
          </label>
          <input
            id="cui-input"
            className="add-company__input"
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

          {!companyPreview && (
            <button
              type="submit"
              className="add-company__btn"
              disabled={cuiLoading || cui.replace(/\D/g, '').length < 4}
            >
              {cuiLoading ? 'Se verifică...' : 'Verifică CUI'}
            </button>
          )}

          {/* Company preview */}
          {companyPreview && (
            <div className="add-company__preview">
              <h3 className="add-company__preview-name">
                {companyPreview.denumire}
              </h3>
              <p className="add-company__preview-address">
                {companyPreview.adresa}
              </p>
              <span className="add-company__preview-badge">Firmă activă</span>

              <button
                type="button"
                className="add-company__btn"
                onClick={() => setStep(2)}
              >
                Continuă
              </button>
            </div>
          )}
        </form>
      )}

      {/* ---- Step 2 ---- */}
      {step === 2 && (
        <form className="add-company__form" onSubmit={handleSubmit}>
          {/* Company summary */}
          <div className="add-company__summary">
            <strong>{companyPreview.denumire}</strong>
            <span>CUI: {companyPreview.cui}</span>
          </div>

          <label className="add-company__label" htmlFor="doc-type">
            Tipul documentului
          </label>
          <select
            id="doc-type"
            className="add-company__select"
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
          >
            {DOC_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          <label className="add-company__label" htmlFor="doc-file">
            Încarcă documentul
          </label>
          <div className="add-company__upload">
            <input
              id="doc-file"
              type="file"
              accept={ACCEPTED_EXTENSIONS}
              onChange={handleFileChange}
              className="add-company__file-input"
            />
            {file && (
              <div className="add-company__file-info">
                <span className="add-company__file-name">{file.name}</span>
                <span className="add-company__file-size">
                  {formatFileSize(file.size)}
                </span>
              </div>
            )}
          </div>

          <div className="add-company__actions">
            <button
              type="button"
              className="add-company__btn add-company__btn--secondary"
              onClick={() => setStep(1)}
              disabled={submitting}
            >
              Înapoi
            </button>
            <button
              type="submit"
              className="add-company__btn"
              disabled={submitting || !file}
            >
              {submitting ? 'Se trimite...' : 'Trimite cererea'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
