import { useEffect, useState, useMemo, useCallback, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../lib/AuthProvider'
import FavoriteStar from '../components/FavoriteStar'

const EXP_LABELS = {
  'fara experienta': 'Fara experienta',
  'entry': 'Entry-level',
  'mid': 'Mid-level',
  'senior': 'Senior',
  'executiv': 'Executiv'
}

const FILTERS_STORAGE_KEY = 'jobusor:job-board-filters'
const RETURN_SCROLL_KEY = 'jobusor:job-board-return-scroll'
const defaultFilters = {
  search: '', country: '', city: '', work_modes: [], experience_level: [], job_type: []
}

function readSavedFilters() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(FILTERS_STORAGE_KEY) || 'null')
    if (!saved) return defaultFilters
    const { work_mode: legacyWorkMode, is_remote: legacyIsRemote, ...savedFilters } = saved
    return {
      ...defaultFilters,
      ...savedFilters,
      work_modes: saved.work_modes ?? (legacyWorkMode ? [legacyWorkMode] : legacyIsRemote ? ['remote'] : []),
    }
  } catch {
    return defaultFilters
  }
}

function readViewedJobIds(profileId) {
  if (!profileId) return new Set()
  try {
    return new Set(JSON.parse(localStorage.getItem(`jobusor:viewed-jobs:${profileId}`) || '[]'))
  } catch {
    return new Set()
  }
}

function MultiSelectFilter({ label, name, options, selected, placeholder, onToggle }) {
  const [open, setOpen] = useState(false)
  const filterRef = useRef(null)
  const selectedOptions = options.filter(option => selected.includes(option.value))

  useEffect(() => {
    if (!open) return undefined
    const closeOnOutsideClick = (event) => {
      if (!filterRef.current?.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return (
    <div className="jb-field">
      <span className="jb-field__label">{label}</span>
      <div className="jb-multiselect" ref={filterRef}>
        <button
          type="button"
          className="jb-select jb-multiselect__trigger"
          aria-haspopup="true"
          aria-expanded={open}
          onClick={() => setOpen(value => !value)}
        >
          <span className="jb-multiselect__value">
            {selectedOptions.length ? selectedOptions[0].label : placeholder}
            {selectedOptions.length > 1 && <span className="jb-multiselect__more">+{selectedOptions.length - 1}</span>}
          </span>
          <svg className={`jb-multiselect__chevron ${open ? 'jb-multiselect__chevron--open' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        <span className="jb-field__hint">Poți selecta mai multe opțiuni.</span>
        {open && (
          <div className="jb-multiselect__menu" role="group" aria-label={label}>
            {options.map(option => (
              <label className="jb-multiselect__option" key={option.value}>
                <input
                  type="checkbox"
                  checked={selected.includes(option.value)}
                  onChange={() => onToggle(name, option.value)}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default function JobBoardPage() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [jobs, setJobs] = useState([])
  const [savedJobs, setSavedJobs] = useState(new Set())
  const [appliedJobs, setAppliedJobs] = useState(new Set())
  const [viewedJobs, setViewedJobs] = useState(() => readViewedJobIds(profile?.id))
  const [loading, setLoading] = useState(true)
  const [jobsError, setJobsError] = useState('')
  const [legacyModeWarning, setLegacyModeWarning] = useState(false)
  const [availableLocations, setAvailableLocations] = useState({})
  const jobsRequestRef = useRef(0)

  const [filters, setFilters] = useState(readSavedFilters)
  const [returnScrollPosition] = useState(() => {
    const saved = sessionStorage.getItem(RETURN_SCROLL_KEY)
    sessionStorage.removeItem(RETURN_SCROLL_KEY)
    return saved === null ? null : Number(saved)
  })
  const scrollRestored = useRef(false)

  useEffect(() => {
    sessionStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify(filters))
  }, [filters])

  useEffect(() => {
    if (profile?.role !== 'candidat') {
      setAppliedJobs(new Set())
      setViewedJobs(new Set())
      return
    }

    setViewedJobs(readViewedJobIds(profile.id))
    supabase.from('applications').select('job_id').eq('candidate_id', profile.id)
      .then(({ data, error }) => {
        if (!error && data) setAppliedJobs(new Set(data.map(application => application.job_id)))
      })
  }, [profile?.id, profile?.role])

  useEffect(() => {
    if (loading || returnScrollPosition === null || scrollRestored.current) return
    scrollRestored.current = true
    requestAnimationFrame(() => window.scrollTo({ top: returnScrollPosition, behavior: 'auto' }))
  }, [loading, jobs, returnScrollPosition])

  useEffect(() => {
    async function fetchLocations() {
      const { data, error } = await supabase
        .from('jobs')
        .select('country, city')
        .eq('status', 'activ')

      if (!error && data) {
        const locs = {}
        data.forEach(job => {
          if (!job.country) return
          if (!locs[job.country]) locs[job.country] = new Set()
          if (job.city) locs[job.country].add(job.city)
        })

        const formatted = {}
        Object.keys(locs).forEach(country => {
          formatted[country] = Array.from(locs[country]).sort()
        })
        setAvailableLocations(formatted)
      }
    }
    fetchLocations()
  }, [])

  useEffect(() => {
    fetchJobs()
  }, [filters])

  async function fetchJobs() {
    const requestId = ++jobsRequestRef.current
    setLoading(true)
    setJobsError('')

    const requiresCity = filters.work_modes.some(mode => mode === 'on-site' || mode === 'hybrid')
    if (requiresCity && (!filters.country || !filters.city)) {
      if (requestId !== jobsRequestRef.current) return
      setJobs([])
      setLoading(false)
      return
    }

    const buildJobsQuery = (legacyMode = false, selectedModes = filters.work_modes) => {
      let query = supabase
        .from('jobs')
        .select('*, companies!inner(name)')
        .eq('status', 'activ')
        .order('created_at', { ascending: false })

      if (selectedModes.length) {
        if (legacyMode) {
          const wantsRemote = selectedModes.includes('remote')
          const wantsOnSite = selectedModes.includes('on-site')
          if (wantsRemote !== wantsOnSite) query = query.eq('is_remote', wantsRemote)
        } else {
          query = query.in('work_mode', selectedModes)
        }
      }
      if (filters.country) query = query.eq('country', filters.country)
      if (filters.city) query = query.eq('city', filters.city)
      if (filters.experience_level.length) query = query.in('experience_level', filters.experience_level)
      if (filters.job_type.length) query = query.in('job_type', filters.job_type)
      if (filters.search.trim()) {
        query = query.or(`title.ilike.%${filters.search.trim()}%,description.ilike.%${filters.search.trim()}%`)
      }
      return query
    }

    let { data, error } = await buildJobsQuery()
    const missingWorkModeColumn = error && /work_mode/i.test(error.message || '') && (
      error.code === '42703' || error.code === 'PGRST204' || /does not exist|schema cache|could not find/i.test(error.message || '')
    )

    if (missingWorkModeColumn && filters.work_modes.length) {
      const hybridSelected = filters.work_modes.includes('hybrid')
      setLegacyModeWarning(hybridSelected)
      const fallbackModes = filters.work_modes.filter(mode => mode !== 'hybrid')
      if (fallbackModes.length === 0) {
        if (requestId !== jobsRequestRef.current) return
        setJobs([])
        setJobsError('Filtrul Hybrid necesită actualizarea structurii bazei de date. Aplică migrarea 015 pentru a-l folosi.')
        setLoading(false)
        return
      }
      ;({ data, error } = await buildJobsQuery(true, fallbackModes))
    } else if (!error) {
      setLegacyModeWarning(false)
    }

    if (requestId !== jobsRequestRef.current) return

    if (!error && data) {
      setJobs(data)
      // Fetch saved jobs if candidate
      if (profile?.role === 'candidat') {
        const { data: savedData } = await supabase
          .from('saved_jobs')
          .select('job_id')
          .eq('candidate_id', profile.id)
        if (savedData) {
          if (requestId !== jobsRequestRef.current) return
          setSavedJobs(new Set(savedData.map(s => s.job_id)))
        }
      }
    } else {
      console.error(error)
      setJobs([])
      setJobsError('Nu am putut încărca joburile. Verifică filtrele și încearcă din nou.')
    }
    
    setLoading(false)
  }

  const toggleSaveJob = async (e, jobId) => {
    e.preventDefault()
    e.stopPropagation()

    if (!profile || profile.role !== 'candidat') {
      navigate('/auth')
      return
    }

    const isSaved = savedJobs.has(jobId)
    const newSaved = new Set(savedJobs)
    
    if (isSaved) {
      newSaved.delete(jobId)
      setSavedJobs(newSaved)
      await supabase.from('saved_jobs').delete().match({ candidate_id: profile.id, job_id: jobId })
    } else {
      newSaved.add(jobId)
      setSavedJobs(newSaved)
      await supabase.from('saved_jobs').insert({ candidate_id: profile.id, job_id: jobId })
    }
  }

  const handleFilterChange = useCallback((e) => {
    const { name, value, type, checked } = e.target
    setFilters(f => ({ ...f, [name]: type === 'checkbox' ? checked : value }))
  }, [])

  const handleCountryChange = useCallback((e) => {
    setFilters(f => ({ ...f, country: e.target.value, city: '' }))
  }, [])

  const resetFilters = useCallback(() => {
    setFilters(defaultFilters)
  }, [])

  const toggleMultiFilter = useCallback((name, value) => {
    setFilters(current => ({
      ...current,
      [name]: current[name].includes(value)
        ? current[name].filter(item => item !== value)
        : [...current[name], value],
    }))
  }, [])

  const sortedCountries = useMemo(
    () => Object.keys(availableLocations).sort(),
    [availableLocations]
  )

  const citiesForCountry = useMemo(
    () => (filters.country && availableLocations[filters.country]) || [],
    [filters.country, availableLocations]
  )

  const requiresCity = filters.work_modes.some(mode => mode === 'on-site' || mode === 'hybrid')
  const citySelectionMissing = requiresCity && (!filters.country || !filters.city)

  const rememberListPosition = () => {
    sessionStorage.setItem(RETURN_SCROLL_KEY, String(window.scrollY))
  }

  return (
    <div className="dash-layout jb-layout">
      
      {/* Sidebar Filters */}
      <aside className="jb-sidebar">
        <h2 className="jb-sidebar__title">Filtreaza joburile</h2>

        {/* Free text search */}
        <div className="jb-field">
          <label className="jb-field__label">Cauta dupa cuvant cheie</label>
          <input
            type="text"
            name="search"
            value={filters.search}
            onChange={handleFilterChange}
            placeholder="Ex: React, Python, Manager..."
            className="jb-select"
            style={{ padding: '8px 12px' }}
          />
        </div>

        <MultiSelectFilter
          label="Mod de lucru"
          name="work_modes"
          selected={filters.work_modes}
          placeholder="Toate modurile"
          onToggle={toggleMultiFilter}
          options={[
            { value: 'on-site', label: 'On-site' },
            { value: 'hybrid', label: 'Hybrid' },
            { value: 'remote', label: 'Remote' },
          ]}
        />
          {filters.work_modes.includes('remote') && <p className="jb-field__hint jb-field__remote-hint">La Remote, locația este opțională. Alege o țară sau un oraș dacă vrei să restrângi rezultatele.</p>}

        <div className="jb-field">
          <label className="jb-field__label" htmlFor="filter-country">Țara{requiresCity ? ' *' : ''}</label>
          <select id="filter-country" name="country" value={filters.country} onChange={handleCountryChange} className="jb-select" aria-required={requiresCity}>
            <option value="">{requiresCity ? 'Alege o țară' : 'Toate țările'}</option>
            {sortedCountries.map(country => (
              <option key={country} value={country}>{country}</option>
            ))}
          </select>
          <p className="jb-field__hint">Alege o țară pentru a putea filtra după oraș.</p>
        </div>

        <div className={`jb-field ${!filters.country ? 'jb-field--dependent' : ''}`}>
          <label className="jb-field__label" htmlFor="filter-city">Oraș{requiresCity ? ' *' : ''}</label>
          <select id="filter-city" name="city" value={filters.city} onChange={handleFilterChange} disabled={!filters.country} className="jb-select" aria-required={requiresCity} aria-describedby="city-filter-hint">
            <option value="">{!filters.country ? 'Selectează mai întâi o țară' : requiresCity ? 'Alege un oraș' : 'Toate orașele'}</option>
            {citiesForCountry.map(city => (
              <option key={city} value={city}>{city}</option>
            ))}
          </select>
          <p className="jb-field__hint" id="city-filter-hint">
            {citySelectionMissing ? 'Pentru On-site și Hybrid, alege țara și orașul ca să vezi rezultatele.' : filters.country ? `Orașe disponibile în ${filters.country}.` : 'Filtrul de oraș se activează după alegerea țării.'}
          </p>
        </div>

        <MultiSelectFilter
          label="Nivel de experiență"
          name="experience_level"
          selected={filters.experience_level}
          placeholder="Toate nivelurile"
          onToggle={toggleMultiFilter}
          options={[
            { value: 'fara experienta', label: 'Fără experiență' },
            { value: 'entry', label: 'Entry-level' },
            { value: 'mid', label: 'Mid-level' },
            { value: 'senior', label: 'Senior' },
            { value: 'executiv', label: 'Executiv' },
          ]}
        />

        <MultiSelectFilter
          label="Tip job"
          name="job_type"
          selected={filters.job_type}
          placeholder="Toate tipurile"
          onToggle={toggleMultiFilter}
          options={[
            { value: 'full-time', label: 'Full-time' },
            { value: 'part-time', label: 'Part-time' },
            { value: 'contract', label: 'Contract' },
            { value: 'internship', label: 'Internship' },
          ]}
        />
        
        <button onClick={resetFilters} className="jb-reset-btn">
          Reseteaza filtrele
        </button>
      </aside>

      {/* Main List */}
      <main className="jb-main">
        <h1 className="jb-main__title">Joburi disponibile</h1>
        <p className="jb-main__subtitle">Afisam {jobs.length} rezultate bazate pe filtrele tale.</p>
        {legacyModeWarning && !jobsError && <p className="jb-filter-warning">Rezultatele Hybrid sunt indisponibile momentan. Baza de date nu are încă structura necesară (migrarea 015).</p>}

        {loading ? (
          <div className="page-loader" style={{ minHeight: '200px' }}>
            <div className="page-loader__spinner" />
          </div>
        ) : jobsError ? (
          <div className="jb-empty" role="alert">
            <h3>Nu am putut aplica filtrul</h3>
            <p>{jobsError}</p>
          </div>
        ) : jobs.length === 0 ? (
          <div className="jb-empty">
            <h3>Nu am gasit niciun job</h3>
            <p>Incearca sa schimbi filtrele pentru a vedea mai multe rezultate.</p>
          </div>
        ) : (
          <div className="jb-grid">
            {jobs.map(job => (
              <article key={job.id} className="jb-card">
                <Link to={`/jobs/${job.id}`} className="jb-card__link" onClick={rememberListPosition}>
                  <div className="jb-card__header">
                    <div>
                      <div className="jb-card__title-row">
                        <h2 className="jb-card__title">{job.title}</h2>
                        {profile?.role === 'candidat' && (appliedJobs.has(job.id) || viewedJobs.has(job.id)) && (
                          <span className={`jb-card__history ${appliedJobs.has(job.id) ? 'jb-card__history--applied' : ''}`}>
                            {appliedJobs.has(job.id) ? 'Applied' : 'Viewed'}
                          </span>
                        )}
                      </div>
                      <div className="jb-card__company">{job.companies?.name}</div>
                    </div>
                  </div>

                  <div className="jb-card__meta">
                    <span className="jb-card__work-mode">{job.work_mode === 'hybrid' ? 'Hybrid' : job.work_mode === 'remote' || job.is_remote ? 'Remote' : 'On-site'}</span>
                    <span>{[job.city, job.country].filter(Boolean).join(', ') || (job.work_mode === 'remote' || job.is_remote ? 'Oriunde' : 'Locație nespecificată')}</span>
                    <span>{EXP_LABELS[job.experience_level] || job.experience_level}</span>
                    <span>{job.job_type}</span>
                    {(job.salary_min || job.salary_max) && (
                      <span className="jb-card__salary">
                        {job.salary_min && job.salary_max
                          ? `${job.salary_min.toLocaleString()} – ${job.salary_max.toLocaleString()} RON`
                          : job.salary_min
                          ? `De la ${job.salary_min.toLocaleString()} RON`
                          : `Până la ${job.salary_max.toLocaleString()} RON`
                        }
                      </span>
                    )}
                  </div>

                  <p className="jb-card__desc">{job.description}</p>
                </Link>
                {(!profile || profile.role === 'candidat') && (
                  <button
                    type="button"
                    onClick={(e) => toggleSaveJob(e, job.id)}
                    className={`jb-card__favorite ${savedJobs.has(job.id) ? 'jb-card__favorite--saved' : ''}`}
                    aria-label={savedJobs.has(job.id) ? 'Elimină jobul din favorite' : 'Adaugă jobul la favorite'}
                    aria-pressed={savedJobs.has(job.id)}
                    title={savedJobs.has(job.id) ? 'Elimină din favorite' : 'Adaugă la favorite'}
                  >
                    <FavoriteStar filled={savedJobs.has(job.id)} />
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
