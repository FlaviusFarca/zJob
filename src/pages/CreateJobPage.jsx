import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import EmpLayout from '../components/emp/EmpLayout'
import EmpCard from '../components/emp/EmpCard'
import EmpEmptyState from '../components/emp/EmpEmptyState'
import EmpButton from '../components/emp/EmpButton'
import EmpLoading from '../components/emp/EmpLoading'

const DRAFT_KEY = 'zjob_draft_job'

const locationData = {
  România: ['București', 'Cluj-Napoca', 'Timișoara', 'Iași', 'Brașov', 'Constanța', 'Craiova', 'Galați', 'Oradea', 'Ploiești', 'Sibiu', 'Arad', 'Pitești'],
  'Statele Unite': ['New York', 'San Francisco', 'Los Angeles', 'Chicago', 'Austin', 'Seattle', 'Miami'],
  'Marea Britanie': ['Londra', 'Manchester', 'Birmingham', 'Edinburgh', 'Glasgow'],
  Germania: ['Berlin', 'München', 'Hamburg', 'Frankfurt', 'Köln'],
  Franța: ['Paris', 'Lyon', 'Marseille', 'Toulouse', 'Nice'],
  Italia: ['Roma', 'Milano', 'Napoli', 'Torino', 'Palermo'],
  Spania: ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Zaragoza'],
}

export default function CreateJobPage() {
  const { profile } = useAuth()
  const navigate = useNavigate()

  const [companies, setCompanies] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const [form, setForm] = useState({
    company_id: '',
    title: '',
    description: '',
    responsibilities: '',
    requirements: '',
    benefits: '',
    country: 'România',
    city: '',
    work_mode: 'on-site',
    experience_level: 'entry',
    job_type: 'full-time',
    salary_min: '',
    salary_max: '',
  })

  useEffect(() => {
    async function fetchVerifiedCompanies() {
      const { data, error } = await supabase
        .from('companies')
        .select('id, name')
        .eq('owner_id', profile.id)
        .eq('status', 'verified')

      if (!error && data) {
        setCompanies(data)
        if (data.length > 0) {
          setForm((f) => ({ ...f, company_id: data[0].id }))
        }
      }
      setLoading(false)
    }
    fetchVerifiedCompanies()
  }, [profile.id])

  // Restore draft from localStorage on mount if no form values yet
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY)
      if (raw && (!form.title && !form.description && !form.requirements)) {
        const draft = JSON.parse(raw)
        setForm((prev) => ({ ...prev, ...draft }))
      }
    } catch {
      // ignore parse errors
    }
  }, [])

  // Persist draft to localStorage on every change (debounced implicitly by state)
  useEffect(() => {
    if (!form.title && !form.description && !form.requirements) return
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(form))
    } catch {
      // ignore quota errors
    }
  }, [form])

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!form.company_id) {
      setError('Trebuie să ai cel puțin o firmă aprobată pentru a posta un anunț.')
      return
    }

    if (!form.title.trim()) {
      setError('Titlul jobului este obligatoriu.')
      return
    }

    if (!form.description.trim()) {
      setError('Descrierea rolului este obligatorie.')
      return
    }

    if (form.salary_min && form.salary_max && Number(form.salary_min) > Number(form.salary_max)) {
      setError('Salariul minim nu poate fi mai mare decât salariul maxim.')
      return
    }

    setSubmitting(true)
    try {
      const { data, error: insertError } = await supabase
        .from('jobs')
        .insert({
          company_id: form.company_id,
          title: form.title.trim(),
          description: form.description.trim(),
          responsibilities: form.responsibilities.trim(),
          requirements: form.requirements.trim(),
          benefits: form.benefits.trim(),
          country: form.country || null,
          city: form.city || null,
          work_mode: form.work_mode,
          is_remote: form.work_mode === 'remote',
          experience_level: form.experience_level,
          job_type: form.job_type,
          salary_min: form.salary_min ? Number(form.salary_min) : null,
          salary_max: form.salary_max ? Number(form.salary_max) : null,
          status: 'activ',
        })
        .select()
        .single()

      if (insertError) throw insertError

      try {
        localStorage.removeItem(DRAFT_KEY)
      } catch {
        // ignore
      }

      navigate(`/dashboard/jobs/${data.id}/applications`)
    } catch (err) {
      setError(err.message || 'Eroare la postarea jobului.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSaveDraft = () => {
    if (!form.title.trim() && !form.description.trim() && !form.requirements.trim()) {
      setError('Nu există conținut de salvat ca desen.')
      return
    }
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(form))
      setError('')
    } catch {
      setError('Nu s-a putut salva desenul.')
    }
  }

  const handleClearDraft = () => {
    setForm({
      company_id: form.company_id,
      title: '',
      description: '',
      responsibilities: '',
      requirements: '',
      benefits: '',
      country: 'România',
      city: '',
      work_mode: 'on-site',
      experience_level: 'entry',
      job_type: 'full-time',
      salary_min: '',
      salary_max: '',
    })
    try {
      localStorage.removeItem(DRAFT_KEY)
    } catch {
      // ignore
    }
    setError('')
  }

  if (loading) {
    return (
      <EmpLayout title="Postează un anunț nou" subtitle="Se încarcă...">
        <EmpLoading message="Se încarcă companiile..." full />
      </EmpLayout>
    )
  }

  if (companies.length === 0) {
    return (
      <EmpLayout title="Postează un anunț nou" subtitle="Fără firmă aprobată.">
        <EmpCard className="emp-create-job-empty-card">
          <EmpEmptyState
            title="Firma ta nu este aprobată încă"
            description="Pentru a posta anunțuri de angajare, trebuie să înregistrezi o firmă și să aștepți aprobarea acesteia de către echipa noastră."
            actionLabel="Înregistrează o firmă nouă"
            actionTo="/dashboard/company/new"
            icon="briefcase"
            tone="warn"
          />
        </EmpCard>
      </EmpLayout>
    )
  }

  return (
    <EmpLayout title="Postează un anunț nou" subtitle="Completează detaliile poziției și publică anunțul.">
      {error && <div className="emp-alert emp-alert--error" role="alert">{error}</div>}

      <form onSubmit={handleSubmit} className="emp-job-form">
        <div className="emp-form-group">
          <label className="emp-form-label" htmlFor="company-select">Alege firma angajatoare</label>
          <select
            id="company-select"
            name="company_id"
            className="emp-form-select"
            value={form.company_id}
            onChange={handleChange}
            required
          >
            {companies.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="emp-form-group">
          <label className="emp-form-label" htmlFor="job-title">Titlu Job</label>
          <input
            id="job-title"
            type="text"
            name="title"
            className="emp-form-input"
            value={form.title}
            onChange={handleChange}
            required
            placeholder="ex: Software Engineer, Casier..."
          />
        </div>

        <div className="emp-form-group">
          <label className="emp-form-label" htmlFor="job-description">Descrierea rolului</label>
          <textarea
            id="job-description"
            name="description"
            className="emp-form-textarea"
            value={form.description}
            onChange={handleChange}
            required
            placeholder="Descrie pe scurt rolul, echipa și scopul poziției..."
            rows={5}
          />
        </div>

        <div className="emp-form-group">
          <label className="emp-form-label" htmlFor="job-responsibilities">Responsabilități</label>
          <textarea
            id="job-responsibilities"
            name="responsibilities"
            className="emp-form-textarea"
            value={form.responsibilities}
            onChange={handleChange}
            required
            placeholder="Ce va face persoana angajată? Adaugă fiecare responsabilitate pe un rând separat."
            rows={5}
          />
        </div>

        <div className="emp-form-group">
          <label className="emp-form-label" htmlFor="job-requirements">Cerințe</label>
          <textarea
            id="job-requirements"
            name="requirements"
            className="emp-form-textarea"
            value={form.requirements}
            onChange={handleChange}
            required
            placeholder="Experiență, competențe și calificări necesare..."
            rows={5}
          />
        </div>

        <div className="emp-form-group">
          <label className="emp-form-label" htmlFor="job-benefits">
            Beneficii <span style={{ fontWeight: 400 }}>(opțional)</span>
          </label>
          <textarea
            id="job-benefits"
            name="benefits"
            className="emp-form-textarea"
            value={form.benefits}
            onChange={handleChange}
            placeholder="Ce oferă compania: buget de învățare, tichete, program flexibil etc."
            rows={3}
          />
        </div>

        <div className="emp-form-group">
          <label className="emp-form-label" htmlFor="work-mode">Mod de lucru</label>
          <select
            id="work-mode"
            name="work_mode"
            className="emp-form-select"
            value={form.work_mode}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                work_mode: e.target.value,
                ...(e.target.value === 'remote' ? { country: '', city: '' } : {}),
              }))
            }
          >
            <option value="on-site">On-site — la sediu</option>
            <option value="hybrid">Hybrid — birou și remote</option>
            <option value="remote">Remote — de oriunde</option>
          </select>
        </div>

        <div className="emp-form-row">
          <div className="emp-form-group">
            <label className="emp-form-label" htmlFor="job-country">Țara</label>
            <select
              id="job-country"
              name="country"
              className="emp-form-select"
              value={form.country}
              onChange={(e) =>
                setForm((f) => ({ ...f, country: e.target.value, city: '' }))
              }
              required={form.work_mode !== 'remote'}
            >
              <option value="">
                {form.work_mode === 'remote' ? 'Oriunde / fără restricție' : 'Alege țara'}
              </option>
              {Object.keys(locationData).map((country) => (
                <option key={country} value={country}>{country}</option>
              ))}
            </select>
          </div>

          <div className="emp-form-group">
            <label className="emp-form-label" htmlFor="job-city">Oraș</label>
            <select
              id="job-city"
              name="city"
              className="emp-form-select"
              value={form.city}
              onChange={handleChange}
              disabled={!form.country}
              required={form.work_mode !== 'remote'}
              aria-describedby="job-city-hint"
            >
              <option value="">
                {form.work_mode === 'remote' ? 'Orice oraș din țara aleasă' : 'Alege orașul'}
              </option>
              {form.country &&
                locationData[form.country] &&
                locationData[form.country].map((city) => (
                  <option key={city} value={city}>{city}</option>
                ))}
            </select>
            <p id="job-city-hint" className="emp-form-hint">
              {form.work_mode === 'remote' && !form.country
                ? 'Lasă țara necompletată pentru un job remote disponibil oriunde.'
                : form.country
                  ? `Alege un oraș din ${form.country}; lasă necompletat pentru toată țara.`
                  : 'Selectează mai întâi țara pentru a activa lista de orașe.'}
            </p>
          </div>
        </div>

        <div className="emp-form-row">
          <div className="emp-form-group">
            <label className="emp-form-label" htmlFor="experience-level">Nivel de experiență</label>
            <select
              id="experience-level"
              name="experience_level"
              className="emp-form-select"
              value={form.experience_level}
              onChange={handleChange}
            >
              <option value="fara experienta">Fără experiență</option>
              <option value="entry">Entry-level (0-2 ani)</option>
              <option value="mid">Mid-level (2-5 ani)</option>
              <option value="senior">Senior (5+ ani)</option>
              <option value="executiv">Executiv / Director</option>
            </select>
          </div>

          <div className="emp-form-group">
            <label className="emp-form-label" htmlFor="job-type">Tip Job</label>
            <select
              id="job-type"
              name="job_type"
              className="emp-form-select"
              value={form.job_type}
              onChange={handleChange}
            >
              <option value="full-time">Normă întreagă (Full-time)</option>
              <option value="part-time">Timp parțial (Part-time)</option>
              <option value="contract">Contract (PFA/SRL)</option>
              <option value="internship">Internship</option>
            </select>
          </div>
        </div>

        <div className="emp-form-row">
          <div className="emp-form-group">
            <label className="emp-form-label" htmlFor="salary-min">Salariu minim lunar (RON, opțional)</label>
            <input
              id="salary-min"
              type="number"
              min="0"
              name="salary_min"
              className="emp-form-input"
              value={form.salary_min}
              onChange={handleChange}
              placeholder="ex: 5000"
            />
          </div>
          <div className="emp-form-group">
            <label className="emp-form-label" htmlFor="salary-max">Salariu maxim lunar (RON, opțional)</label>
            <input
              id="salary-max"
              type="number"
              min="0"
              name="salary_max"
              className="emp-form-input"
              value={form.salary_max}
              onChange={handleChange}
              placeholder="ex: 8000"
            />
          </div>
        </div>

        <div className="emp-form-actions">
          <button
            type="button"
            className="emp-btn emp-btn--ghost"
            onClick={handleSaveDraft}
            disabled={submitting}
          >
            Salvează ca desen
          </button>
          <button type="button" className="emp-btn emp-btn--outline" onClick={handleClearDraft} disabled={submitting}>
            Anulează desenul
          </button>
          <button type="submit" className="emp-btn emp-btn--primary" disabled={submitting}>
            {submitting ? 'Se postează...' : 'Publică anunțul'}
          </button>
        </div>
      </form>
    </EmpLayout>
  )
}
