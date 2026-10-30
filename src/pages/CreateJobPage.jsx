import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'

const locationData = {
  "România": ["București", "Cluj-Napoca", "Timișoara", "Iași", "Brașov", "Constanța", "Craiova", "Galați", "Oradea", "Ploiești", "Sibiu", "Arad", "Pitești"],
  "Statele Unite": ["New York", "San Francisco", "Los Angeles", "Chicago", "Austin", "Seattle", "Miami"],
  "Marea Britanie": ["Londra", "Manchester", "Birmingham", "Edinburgh", "Glasgow"],
  "Germania": ["Berlin", "München", "Hamburg", "Frankfurt", "Köln"],
  "Franța": ["Paris", "Lyon", "Marseille", "Toulouse", "Nice"],
  "Italia": ["Roma", "Milano", "Napoli", "Torino", "Palermo"],
  "Spania": ["Madrid", "Barcelona", "Valencia", "Sevilla", "Zaragoza"]
};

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
          setForm(f => ({ ...f, company_id: data[0].id }))
        }
      }
      setLoading(false)
    }
    fetchVerifiedCompanies()
  }, [profile.id])

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setForm(f => ({ ...f, [name]: type === 'checkbox' ? checked : value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    
    if (!form.company_id) {
      setError('Trebuie să ai cel puțin o firmă aprobată pentru a posta un anunț.')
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
          title: form.title,
          description: form.description,
          responsibilities: form.responsibilities,
          requirements: form.requirements,
          benefits: form.benefits,
          country: form.country || null,
          city: form.city || null,
          work_mode: form.work_mode,
          is_remote: form.work_mode === 'remote',
          experience_level: form.experience_level,
          job_type: form.job_type,
          salary_min: form.salary_min ? Number(form.salary_min) : null,
          salary_max: form.salary_max ? Number(form.salary_max) : null,
          status: 'activ'
        })
        .select()
        .single()

      if (insertError) throw insertError
      navigate('/dashboard/jobs')
    } catch (err) {
      setError(err.message || 'Eroare la postarea jobului.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="dash-loading">Se încarcă...</div>

  if (companies.length === 0) {
    return (
      <div className="dash-layout">
        <div className="dash-main">
          <Link to="/dashboard" className="dash-header-btn">Înapoi la Dashboard</Link>
          <div className="dash-cta" style={{ marginTop: '24px' }}>
            <h2>Firma ta nu este aprobată încă</h2>
            <p>Pentru a posta anunțuri de angajare, trebuie să înregistrezi o firmă și să aștepți aprobarea acesteia de către echipa noastră.</p>
            <Link to="/dashboard/company/new" className="dash-cta__btn">Înregistrează o firmă nouă</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="dash-layout">
      <div className="dash-main">
        <Link to="/dashboard" className="dash-header-btn">Înapoi la Dashboard</Link>
        <h1 className="dash-title">Postează un anunț nou</h1>

        {error && <div className="auth-alert auth-alert--error">{error}</div>}

        <form onSubmit={handleSubmit} className="job-form">
          <div className="job-form-group">
            <label className="job-form-label">Alege firma angajatoare</label>
            <select name="company_id" className="job-form-select" value={form.company_id} onChange={handleChange} required>
              {companies.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="job-form-group">
            <label className="job-form-label">Titlu Job</label>
            <input type="text" name="title" className="job-form-input" value={form.title} onChange={handleChange} required placeholder="ex: Software Engineer, Casier..." />
          </div>

          <div className="job-form-group">
            <label className="job-form-label">Descrierea rolului</label>
            <textarea name="description" className="job-form-textarea" value={form.description} onChange={handleChange} required placeholder="Descrie pe scurt rolul, echipa și scopul poziției..." rows={5} />
          </div>

          <div className="job-form-group">
            <label className="job-form-label">Responsabilități</label>
            <textarea name="responsibilities" className="job-form-textarea" value={form.responsibilities} onChange={handleChange} required placeholder="Ce va face persoana angajată? Adaugă fiecare responsabilitate pe un rând separat." rows={5} />
          </div>

          <div className="job-form-group">
            <label className="job-form-label">Cerințe</label>
            <textarea name="requirements" className="job-form-textarea" value={form.requirements} onChange={handleChange} required placeholder="Experiență, competențe și calificări necesare..." rows={5} />
          </div>

          <div className="job-form-group">
            <label className="job-form-label">Beneficii <span style={{ fontWeight: 400, color: 'var(--c-text-muted)' }}>(opțional)</span></label>
            <textarea name="benefits" className="job-form-textarea" value={form.benefits} onChange={handleChange} placeholder="Ce oferă compania: buget de învățare, tichete, program flexibil etc." rows={3} />
          </div>

          <div className="job-form-group">
            <label className="job-form-label">Mod de lucru</label>
            <select name="work_mode" className="job-form-select" value={form.work_mode} onChange={e => setForm(f => ({ ...f, work_mode: e.target.value, ...(e.target.value === 'remote' ? { country: '', city: '' } : {}) }))}>
              <option value="on-site">On-site — la sediu</option>
              <option value="hybrid">Hybrid — birou și remote</option>
              <option value="remote">Remote — de oriunde</option>
            </select>
          </div>

          <div className="job-form-row">
            <div className="job-form-group">
              <label className="job-form-label">Țara</label>
              <select name="country" className="job-form-select" value={form.country} onChange={(e) => {
                setForm(f => ({ ...f, country: e.target.value, city: '' }))
              }} required={form.work_mode !== 'remote'}>
                <option value="">{form.work_mode === 'remote' ? 'Oriunde / fără restricție' : 'Alege țara'}</option>
                {Object.keys(locationData).map(country => (
                  <option key={country} value={country}>{country}</option>
                ))}
              </select>
            </div>

            <div className="job-form-group">
              <label className="job-form-label">Oraș</label>
              <select name="city" className="job-form-select" value={form.city} onChange={handleChange} disabled={!form.country} required={form.work_mode !== 'remote'} aria-describedby="job-city-hint">
                <option value="">{form.work_mode === 'remote' ? 'Orice oraș din țara aleasă' : 'Alege orașul'}</option>
                {form.country && locationData[form.country] && locationData[form.country].map(city => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>
              <p id="job-city-hint" className="job-form-hint">
                {form.work_mode === 'remote' && !form.country ? 'Lasă țara necompletată pentru un job remote disponibil oriunde.' : form.country ? `Alege un oraș din ${form.country}; lasă necompletat pentru toată țara.` : 'Selectează mai întâi țara pentru a activa lista de orașe.'}
              </p>
            </div>
          </div>

          <div className="job-form-row">
            <div className="job-form-group">
              <label className="job-form-label">Nivel de experiență</label>
              <select name="experience_level" className="job-form-select" value={form.experience_level} onChange={handleChange}>
                <option value="fara experienta">Fără experiență</option>
                <option value="entry">Entry-level (0-2 ani)</option>
                <option value="mid">Mid-level (2-5 ani)</option>
                <option value="senior">Senior (5+ ani)</option>
                <option value="executiv">Executiv / Director</option>
              </select>
            </div>

            <div className="job-form-group">
              <label className="job-form-label">Tip Job</label>
              <select name="job_type" className="job-form-select" value={form.job_type} onChange={handleChange}>
                <option value="full-time">Normă întreagă (Full-time)</option>
                <option value="part-time">Timp parțial (Part-time)</option>
                <option value="contract">Contract (PFA/SRL)</option>
                <option value="internship">Internship</option>
              </select>
            </div>
          </div>

          <div className="job-form-row">
            <div className="job-form-group">
              <label className="job-form-label" htmlFor="salary_min">Salariu minim lunar (RON, opțional)</label>
              <input id="salary_min" type="number" min="0" name="salary_min" className="job-form-input" value={form.salary_min} onChange={handleChange} placeholder="ex: 5000" />
            </div>
            <div className="job-form-group">
              <label className="job-form-label" htmlFor="salary_max">Salariu maxim lunar (RON, opțional)</label>
              <input id="salary_max" type="number" min="0" name="salary_max" className="job-form-input" value={form.salary_max} onChange={handleChange} placeholder="ex: 8000" />
            </div>
          </div>

          <button type="submit" className="auth-btn auth-btn--primary" disabled={submitting}>
            {submitting ? 'Se postează...' : 'Postează anunțul'}
          </button>
        </form>
      </div>
    </div>
  )
}
