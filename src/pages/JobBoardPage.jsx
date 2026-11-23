import { useEffect, useState, useMemo, useCallback, useRef } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../lib/AuthProvider'
import FavoriteStar from '../components/FavoriteStar'
import { useTranslation } from 'react-i18next'
import { FILTERS_STORAGE_KEY, readCachedJobCount, readSavedJobFilters, saveCachedJobCount } from '../lib/jobBoardCache'
import { EXPERIENCE_LEVEL_OPTIONS } from '../lib/jobConstants'
import { calculateJobSkillMatch } from '../lib/skillMatch'

const RETURN_SCROLL_KEY = 'jobusor:job-board-return-scroll'
const JOB_PAGE_SIZE = 20
const defaultFilters = {
  search: '', country: '', city: '', work_modes: [], experience_level: [], job_type: [],
  onlyWithSalary: false, minSalary: ''
}

function readViewedJobIds(profileId) {
  if (!profileId) return new Set()
  try {
    return new Set(JSON.parse(localStorage.getItem(`jobusor:viewed-jobs:${profileId}`) || '[]'))
  } catch {
    return new Set()
  }
}

function MultiSelectFilter({ label, name, options, selected, placeholder, hint, onToggle }) {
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
      <span className="jb-field__label" id={`${name}-filter-label`}>{label}</span>
      <div className="jb-multiselect" ref={filterRef}>
        <button
          type="button"
          className="jb-select jb-multiselect__trigger"
          aria-labelledby={`${name}-filter-label`}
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
        <span className="jb-field__hint">{hint}</span>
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
  const { t } = useTranslation()
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [jobs, setJobs] = useState([])
  const [resultCount, setResultCount] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState('')
  const [page, setPage] = useState(0)
  const [savedJobs, setSavedJobs] = useState(new Set())
  const [appliedJobs, setAppliedJobs] = useState(new Set())
  const [viewedJobs, setViewedJobs] = useState(() => readViewedJobIds(profile?.id))
  const [expandedJobs, setExpandedJobs] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [jobsError, setJobsError] = useState('')
  const [legacyModeWarning, setLegacyModeWarning] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [sort, setSort] = useState('newest')
  const [applyingJobId, setApplyingJobId] = useState(null)
  const [applyError, setApplyError] = useState('')
  const [availableLocations, setAvailableLocations] = useState({})
  const jobsRequestRef = useRef(0)

  const [filters, setFilters] = useState(() => {
    const saved = readSavedJobFilters()
    if ([...searchParams.keys()].length === 0) return saved
    const next = { ...defaultFilters }
    if (searchParams.has('search')) next.search = searchParams.get('search') || ''
    if (searchParams.has('country')) next.country = searchParams.get('country') || ''
    if (searchParams.has('city')) next.city = searchParams.get('city') || ''
    if (searchParams.has('onlyWithSalary')) next.onlyWithSalary = searchParams.get('onlyWithSalary') === 'true'
    if (searchParams.has('minSalary')) next.minSalary = searchParams.get('minSalary') || ''
    const allowedExp = EXPERIENCE_LEVEL_OPTIONS.map(o => o.value)
    const exp = searchParams.getAll('experience_level').flatMap(v => v.split(',')).map(v => v.trim()).filter(v => allowedExp.includes(v))
    if (exp.length) next.experience_level = exp
    const wm = searchParams.getAll('work_mode').flatMap(v => v.split(',')).map(v => v.trim()).filter(Boolean)
    if (searchParams.get('remote') === '1' && !wm.includes('remote')) wm.push('remote')
    if (wm.length) next.work_modes = wm
    const jt = searchParams.getAll('job_type').flatMap(v => v.split(',')).map(v => v.trim()).filter(Boolean)
    if (jt.length) next.job_type = jt
    return next
  })
  const [returnScrollPosition] = useState(() => {
    const saved = sessionStorage.getItem(RETURN_SCROLL_KEY)
    sessionStorage.removeItem(RETURN_SCROLL_KEY)
    return saved === null ? null : Number(saved)
  })
  const scrollRestored = useRef(false)

  useEffect(() => {
    sessionStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify(filters))
    const params = new URLSearchParams()
    if (filters.search) params.set('search', filters.search)
    if (filters.country) params.set('country', filters.country)
    if (filters.city) params.set('city', filters.city)
    if (filters.onlyWithSalary) params.set('onlyWithSalary', 'true')
    if (filters.minSalary) params.set('minSalary', filters.minSalary)
    filters.experience_level.forEach(v => params.append('experience_level', v))
    filters.work_modes.forEach(v => params.append('work_mode', v))
    filters.job_type.forEach(v => params.append('job_type', v))
    const qs = params.toString()
    navigate(qs ? `?${qs}` : '', { replace: true })
  }, [filters, navigate])
  useEffect(() => {
    if (profile?.role !== 'candidat') {
      setAppliedJobs(new Set())
      setSavedJobs(new Set())
      setViewedJobs(new Set())
      return
    }

    setViewedJobs(readViewedJobIds(profile.id))

    supabase.from('applications').select('job_id').eq('candidate_id', profile.id)
      .then(({ data, error }) => {
        if (!error && data) setAppliedJobs(new Set(data.map(application => application.job_id)))
      })

    supabase.from('saved_jobs').select('job_id').eq('candidate_id', profile.id)
      .then(({ data, error }) => {
        if (!error && data) setSavedJobs(new Set(data.map(s => s.job_id)))
      })
  }, [profile?.id, profile?.role])

  useEffect(() => {
    if (loading || returnScrollPosition === null || scrollRestored.current) return
    scrollRestored.current = true
    requestAnimationFrame(() => {
      window.scrollTo({ top: returnScrollPosition, behavior: 'auto' })
    })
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
    const timer = window.setTimeout(() => fetchJobs(0, false), filters.search.trim() ? 300 : 0)
    return () => window.clearTimeout(timer)
  }, [filters, sort])

  async function fetchJobs(pageIndex = 0, append = false) {
    const requestId = ++jobsRequestRef.current
    if (append) {
      setLoadingMore(true)
      setLoadMoreError('')
    } else {
      setLoading(true)
      setJobsError('')
      setHasMore(false)
    }

    const requiresCity = filters.work_modes.some(mode => mode === 'on-site' || mode === 'hybrid')
    if (requiresCity && (!filters.country || !filters.city)) {
      if (requestId !== jobsRequestRef.current) return
      setJobs([])
      setResultCount(0)
      saveCachedJobCount(filters, 0)
      setPage(0)
      setLoading(false)
      setLoadingMore(false)
      return
    }

    const buildJobsQuery = (legacyMode = false, selectedModes = filters.work_modes) => {
      let query = supabase
        .from('jobs')
        .select('*, companies!inner(name)', { count: 'exact' })
        .eq('status', 'activ')

      // Sorting
      if (sort === 'salary_desc') {
        query = query.order('salary_max', { ascending: false }).order('created_at', { ascending: false })
      } else if (sort === 'salary_asc') {
        query = query.order('salary_min', { ascending: true }).order('created_at', { ascending: false })
      } else if (sort === 'relevance' && filters.search.trim()) {
        query = query.order('created_at', { ascending: false })
      } else {
        query = query.order('created_at', { ascending: false }).order('id', { ascending: true })
      }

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
      if (filters.onlyWithSalary) {
        query = query.or('salary_min.not.is.null,salary_max.not.is.null')
      }
      if (filters.minSalary && Number(filters.minSalary) > 0) {
        const minSal = Number(filters.minSalary)
        query = query.or(`salary_max.gte.${minSal},salary_min.gte.${minSal}`)
      }
      query = query.range(pageIndex * JOB_PAGE_SIZE, (pageIndex + 1) * JOB_PAGE_SIZE - 1)
      return query
    }

    let { data, error, count } = await buildJobsQuery()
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
        setResultCount(0)
        setHasMore(false)
        setJobsError(t('jobBoard.hybrid_unavailable'))
        setLoading(false)
        setLoadingMore(false)
        return
      }
      ;({ data, error, count } = await buildJobsQuery(true, fallbackModes))
    } else if (!error) {
      setLegacyModeWarning(false)
    }

    if (requestId !== jobsRequestRef.current) return

    if (!error && data) {
      setJobs(current => append ? [...current, ...data] : data)
      setResultCount(count || 0)
      if (!append && typeof count === 'number') saveCachedJobCount(filters, count)
      setHasMore(typeof count === 'number' ? (pageIndex + 1) * JOB_PAGE_SIZE < count : data.length === JOB_PAGE_SIZE)
      setPage(pageIndex)
    } else {
      console.error(error)
      if (append) {
        setLoadMoreError(t('jobBoard.load_more_error'))
      } else {
        setResultCount(0)
        setHasMore(false)
        setJobs([])
        setJobsError(t('jobBoard.load_error_copy'))
      }
    }
    
    setLoading(false)
    setLoadingMore(false)
  }

  const loadMoreJobs = () => {
    if (!loading && !loadingMore && hasMore) fetchJobs(page + 1, true)
  }

  const toggleSaveJob = async (e, jobId) => {
    e.preventDefault()
    e.stopPropagation()

    if (!profile || profile.role !== 'candidat') {
      navigate('/auth')
      return
    }

    const isSaved = savedJobs.has(jobId)
    setSaveError('')
    const { error } = isSaved
      ? await supabase.from('saved_jobs').delete().match({ candidate_id: profile.id, job_id: jobId })
      : await supabase.from('saved_jobs').insert({ candidate_id: profile.id, job_id: jobId })

    if (error) {
      setSaveError(t('jobBoard.save_error'))
      return
    }

    setSavedJobs(current => {
      const next = new Set(current)
      if (isSaved) next.delete(jobId)
      else next.add(jobId)
      return next
    })
  }

  const handleQuickApply = async (e, jobId) => {
    e.preventDefault()
    e.stopPropagation()
    if (!profile || profile.role !== 'candidat') {
      navigate('/auth')
      return
    }
    if (!isDigitalProfileComplete(profile)) {
      navigate('/profile', {
        state: { notice: t('profile.complete_to_apply', { defaultValue: 'Complete your profile before applying to jobs.' }) },
      })
      return
    }
    setApplyingJobId(jobId)
    setApplyError('')
    try {
      const { error } = await supabase
        .from('applications')
        .insert({
          job_id: jobId,
          candidate_id: profile.id,
          cover_letter: '',
          cv_type: 'digital',
          status: 'noua'
        })
      if (error) throw error
      setAppliedJobs(current => new Set([...current, jobId]))
    } catch (err) {
      setApplyError(err.message || t('savedJobs.apply_error', { defaultValue: 'Could not submit application.' }))
    } finally {
      setApplyingJobId(null)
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
  const activeFilterCount = filters.work_modes.length + filters.experience_level.length + filters.job_type.length + Number(Boolean(filters.country)) + Number(Boolean(filters.city)) + Number(Boolean(filters.onlyWithSalary)) + Number(Boolean(filters.minSalary))
  const cachedResultCount = useMemo(() => readCachedJobCount(filters), [filters])
  const loadingSkeletonCount = Math.min(cachedResultCount ?? JOB_PAGE_SIZE, JOB_PAGE_SIZE)

  const rememberListPosition = () => {
    sessionStorage.setItem(RETURN_SCROLL_KEY, String(window.scrollY))
  }

  return (
    <div className="jb-layout">
      <div className="jb-mobile-toolbar">
        <label className="sr-only" htmlFor="mobile-job-search">{t('jobBoard.keyword')}</label>
        <input id="mobile-job-search" type="search" name="search" value={filters.search} onChange={handleFilterChange} placeholder={t('jobBoard.keyword_placeholder')} />
        <button type="button" onClick={() => setFiltersOpen(open => !open)} aria-expanded={filtersOpen} aria-controls="job-board-filters">
          {filtersOpen ? t('jobBoard.hide_filters') : t('jobBoard.filters')}
          {activeFilterCount > 0 && <span className="jb-mobile-toolbar__count">{activeFilterCount}</span>}
        </button>
      </div>
      
      {/* Sidebar Filters */}
      <aside id="job-board-filters" className={`jb-sidebar ${filtersOpen ? 'jb-sidebar--open' : ''}`}>
        <h2 className="jb-sidebar__title">{t('jobBoard.filter_jobs')}</h2>

        {/* Free text search */}
        <div className="jb-field">
          <label className="jb-field__label" htmlFor="filter-keyword">{t('jobBoard.keyword')}</label>
          <input
            id="filter-keyword"
            type="text"
            name="search"
            value={filters.search}
            onChange={handleFilterChange}
            placeholder={t('jobBoard.keyword_placeholder')}
            className="jb-select"
            style={{ padding: '8px 12px' }}
          />
        </div>

        <MultiSelectFilter
          label={t('jobBoard.work_mode')}
          name="work_modes"
          selected={filters.work_modes}
          placeholder={t('jobBoard.all_work_modes')}
          hint={t('jobBoard.multi_hint')}
          onToggle={toggleMultiFilter}
          options={[
            { value: 'on-site', label: t('jobBoard.on_site') },
            { value: 'hybrid', label: t('jobBoard.hybrid') },
            { value: 'remote', label: t('jobBoard.remote') },
          ]}
        />
          {filters.work_modes.includes('remote') && <p className="jb-field__hint jb-field__remote-hint">{t('jobBoard.remote_location_hint')}</p>}

        <div className="jb-field">
          <label className="jb-field__label" htmlFor="filter-country">{t('jobBoard.country')}{requiresCity ? ' *' : ''}</label>
          <select
            id="filter-country"
            name="country"
            value={filters.country}
            onChange={handleCountryChange}
            className="jb-select"
            aria-required={requiresCity}
            style={
              requiresCity && !filters.country
                ? { borderColor: '#059669', boxShadow: '0 0 0 3px rgba(5, 150, 105, 0.14)' }
                : undefined
            }
          >
            <option value="">{requiresCity ? t('jobBoard.choose_country') : t('jobBoard.all_countries')}</option>
            {sortedCountries.map(country => (
              <option key={country} value={country}>{country}</option>
            ))}
          </select>
          <p className="jb-field__hint">{t('jobBoard.country_hint')}</p>
        </div>

        <div className={`jb-field ${!filters.country ? 'jb-field--dependent' : ''}`}>
          <label className="jb-field__label" htmlFor="filter-city">{t('jobBoard.city')}{requiresCity ? ' *' : ''}</label>
          <select
            id="filter-city"
            name="city"
            value={filters.city}
            onChange={handleFilterChange}
            disabled={!filters.country}
            className="jb-select"
            aria-required={requiresCity}
            aria-describedby="city-filter-hint"
            style={
              requiresCity && filters.country && !filters.city
                ? { borderColor: '#059669', boxShadow: '0 0 0 3px rgba(5, 150, 105, 0.14)' }
                : undefined
            }
          >
            <option value="">{!filters.country ? t('jobBoard.choose_country_first') : requiresCity ? t('jobBoard.choose_city') : t('jobBoard.all_cities')}</option>
            {citiesForCountry.map(city => (
              <option key={city} value={city}>{city}</option>
            ))}
          </select>
          <p className="jb-field__hint" id="city-filter-hint">
            {citySelectionMissing ? t('jobBoard.city_required_hint') : filters.country ? t('jobBoard.city_available_hint', { country: filters.country }) : t('jobBoard.city_disabled_hint')}
          </p>
        </div>

        <MultiSelectFilter
          label={t('jobBoard.experience')}
          name="experience_level"
          selected={filters.experience_level}
          placeholder={t('jobBoard.all_experience')}
          hint={t('jobBoard.multi_hint')}
          onToggle={toggleMultiFilter}
          options={[
            { value: 'fara experienta', label: t('jobBoard.no_experience') },
            { value: 'entry', label: t('jobBoard.entry') },
            { value: 'mid', label: t('jobBoard.mid') },
            { value: 'senior', label: t('jobBoard.senior') },
            { value: 'executiv', label: t('jobBoard.executive') },
          ]}
        />

<MultiSelectFilter
          label={t('jobBoard.job_type')}
          name="job_type"
          selected={filters.job_type}
          placeholder={t('jobBoard.all_job_types')}
          hint={t('jobBoard.multi_hint')}
          onToggle={toggleMultiFilter}
          options={[
            { value: 'full-time', label: 'Full-time' },
            { value: 'part-time', label: 'Part-time' },
            { value: 'contract', label: 'Contract' },
            { value: 'internship', label: 'Internship' },
          ]}
        />
        
        <div className="jb-field">
          <label className="jb-field__label" htmlFor="filter-min-salary">
            {t('jobBoardExtras.min_salary_placeholder')}
          </label>
          <input
            id="filter-min-salary"
            type="number"
            min="0"
            name="minSalary"
            value={filters.minSalary}
            onChange={handleFilterChange}
            placeholder="4000"
            className="jb-select"
            style={{ padding: '8px 12px' }}
          />
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px', fontSize: '0.82rem', color: '#374151', cursor: 'pointer' }}>
            <input
              type="checkbox"
              name="onlyWithSalary"
              checked={Boolean(filters.onlyWithSalary)}
              onChange={handleFilterChange}
              style={{ accentColor: '#059669' }}
            />
            <span>{t('jobBoardExtras.only_with_salary')}</span>
          </label>
        </div>
        
        <button type="button" onClick={resetFilters} className="jb-reset-btn">
          {t('jobBoard.reset_filters')}
        </button>

        <div className="jb-field">
          <label className="jb-field__label" htmlFor="filter-sort">{t('jobBoard.sort_by')}</label>
          <select id="filter-sort" value={sort} onChange={e => setSort(e.target.value)} className="jb-select">
            <option value="newest">{t('jobBoard.sort_newest')}</option>
            <option value="salary_desc">{t('jobBoard.sort_salary_desc')}</option>
            <option value="salary_asc">{t('jobBoard.sort_salary_asc')}</option>
            {filters.search.trim() && <option value="relevance">{t('jobBoard.sort_relevance')}</option>}
          </select>
        </div>
      </aside>

      {/* Main List */}
      <main className="jb-main">
        <h1 className="jb-main__title">{t('jobBoard.available_jobs')}</h1>
        <p className="jb-main__subtitle" aria-live="polite">
          {loading
            ? t('jobBoard.loading_count')
            : citySelectionMissing
            ? t('jobBoard.city_required_hint')
            : t('jobBoard.result_count', { count: resultCount })}
        </p>
        {saveError && <p className="jb-filter-warning" role="alert">{saveError}</p>}
        {applyError && <p className="jb-filter-warning" role="alert">{applyError}</p>}
        {legacyModeWarning && !jobsError && <p className="jb-filter-warning">{t('jobBoard.hybrid_unavailable')}</p>}

        {loading ? (
          <div className="jb-grid jb-grid--loading" aria-label={t('jobBoard.loading_count')} aria-busy="true">
            {Array.from({ length: loadingSkeletonCount }, (_, index) => (
              <div className="jb-card-skeleton" key={index} aria-hidden="true">
                <span className="jb-card-skeleton__title" />
                <span className="jb-card-skeleton__company" />
                <span className="jb-card-skeleton__meta" />
                <span className="jb-card-skeleton__description" />
              </div>
            ))}
          </div>
        ) : citySelectionMissing ? (
          <div
            className="jb-empty"
            style={{
              border: '1.5px dashed #10b981',
              backgroundColor: '#f0fdf4',
            }}
          >
            <h3 style={{ color: '#065f46' }}>
              {!filters.country
                ? t('jobBoard.step_select_country_title')
                : t('jobBoard.step_select_city_title', { country: filters.country })}
            </h3>
            <p style={{ color: '#047857', maxWidth: '460px', margin: '0 auto' }}>
              {!filters.country
                ? t('jobBoard.step_select_country_desc')
                : t('jobBoard.step_select_city_desc')}
            </p>
          </div>
        ) : jobsError ? (
          <div className="jb-empty" role="alert">
            <h3>{t('jobBoard.load_error_title')}</h3>
            <p>{jobsError}</p>
          </div>
        ) : jobs.length === 0 ? (
          <div className="jb-empty">
            <h3>{t('jobBoard.empty_title')}</h3>
            <p>{t('jobBoard.empty_copy')}</p>
            <button type="button" onClick={resetFilters} className="jb-empty__reset">{t('jobBoard.reset_filters')}</button>
          </div>
        ) : (
          <>
            <div className="jb-grid">
              {jobs.map(job => {
              const skillMatch = profile?.role === 'candidat' ? calculateJobSkillMatch(profile.skills, job) : { percent: 0, matched: [] }
              return (
                <article key={job.id} className="jb-card">
                  <Link to={`/job-board/${job.id}`} className="jb-card__link" onClick={rememberListPosition}>
                    <div className="jb-card__header">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div className="jb-card__company-avatar">
                          <span style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: 700, color: '#475569' }}>
                            {(job.companies?.name || '?').charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <div className="jb-card__title-row">
                            <h2 className="jb-card__title">{job.title}</h2>
                            {skillMatch.percent > 0 && (
                              <span
                                title={skillMatch.matched.join(', ')}
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: '999px',
                                  backgroundColor: '#ecfdf5',
                                  color: '#047857',
                                  border: '1px solid #a7f3d0',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {t('jobBoardExtras.skill_match', { percent: skillMatch.percent })}
                              </span>
                            )}
                            {profile?.role === 'candidat' && !appliedJobs.has(job.id) && viewedJobs.has(job.id) && (
                              <span className="jb-card__history">
                                {t('jobBoard.viewed')}
                              </span>
                            )}
                          </div>
                          {job.company_id ? (
                            <span
                              role="link"
                              tabIndex={0}
                              onClick={(e) => {
                                e.preventDefault()
                                e.stopPropagation()
                                navigate(`/companies/${job.company_id}`)
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault()
                                  e.stopPropagation()
                                  navigate(`/companies/${job.company_id}`)
                                }
                              }}
                              className="jb-card__company jb-card__company--link"
                            >
                              {job.companies?.name}
                            </span>
                          ) : (
                            <div className="jb-card__company">{job.companies?.name}</div>
                          )}
                        </div>
                      </div>
                    </div>

                  <div className="jb-card__meta">
                    <span className="jb-card__work-mode">{job.work_mode === 'hybrid' ? t('jobBoard.hybrid') : job.work_mode === 'remote' || job.is_remote ? t('jobBoard.remote') : t('jobBoard.on_site')}</span>
                    <span>{[job.city, job.country].filter(Boolean).join(', ') || (job.work_mode === 'remote' || job.is_remote ? t('jobBoard.anywhere') : t('jobBoard.location_unspecified'))}</span>
                    <span>{job.experience_level === 'fara experienta' ? t('jobBoard.no_experience') : job.experience_level === 'entry' ? t('jobBoard.entry') : job.experience_level === 'mid' ? t('jobBoard.mid') : job.experience_level === 'senior' ? t('jobBoard.senior') : job.experience_level === 'executiv' ? t('jobBoard.executive') : job.experience_level}</span>
                    <span>{job.job_type}</span>
                    {(job.salary_min || job.salary_max) && (
                      <span className="jb-card__salary-text">
                        {job.salary_min && job.salary_max
                          ? `${job.salary_min.toLocaleString()} – ${job.salary_max.toLocaleString()} RON`
                          : job.salary_min
                            ? `${t('jobBoard.from')} ${job.salary_min.toLocaleString()} RON`
                            : `${t('jobBoard.up_to')} ${job.salary_max.toLocaleString()} RON`}
                      </span>
                    )}
                  </div>

                  <div className="jb-card__desc-wrapper">
                    <p
                      className={`jb-card__desc ${expandedJobs.has(job.id) ? 'jb-card__desc--expanded' : ''}`}
                      style={{ display: '-webkit-box', WebkitLineClamp: expandedJobs.has(job.id) ? 'unset' : 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', textOverflow: 'ellipsis', margin: 0 }}
                    >
                      {job.description}
                    </p>
                    {job.description && job.description.length > 120 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          setExpandedJobs(prev => {
                            const next = new Set(prev)
                            if (next.has(job.id)) next.delete(job.id)
                            else next.add(job.id)
                            return next
                          })
                        }}
                        className="jb-card__desc-toggle"
                        style={{ marginTop: '6px', fontSize: '13px', fontWeight: 600, color: 'var(--c-accent)', border: 'none', background: 'transparent', cursor: 'pointer', padding: 0, alignSelf: 'flex-start' }}
                      >
                        {expandedJobs.has(job.id) ? t('jobBoard.see_less') : t('jobBoard.see_more')}
                      </button>
                    )}
                  </div>
                  </Link>
                {(!profile || profile.role === 'candidat') && (
                  <div
                    className="jb-card__footer"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '16px 24px',
                      borderTop: '1px solid var(--c-border)',
                      background: 'var(--c-bg)',
                    }}
                  >
                    {profile && profile.role === 'candidat' && (() => {
                      const alreadyApplied = appliedJobs.has(job.id)
                      const isDisabled = applyingJobId === job.id || alreadyApplied
                      return (
                        <button
                          type="button"
                          className="jb-apply-btn"
                          disabled={isDisabled}
                          onClick={(e) => handleQuickApply(e, job.id)}
                        >
                          {applyingJobId === job.id
                            ? t('jobBoard.applying')
                            : alreadyApplied
                            ? t('jobBoard.applied')
                            : t('jobBoard.apply_quick')}
                        </button>
                      )
                    })()}
                    <button
                      type="button"
                      onClick={(e) => toggleSaveJob(e, job.id)}
                      className={`jb-card__favorite ${savedJobs.has(job.id) ? 'jb-card__favorite--saved' : ''}`}
                      aria-label={savedJobs.has(job.id) ? t('jobBoard.remove_favorite', { defaultValue: 'Remove from favorites' }) : t('jobBoard.add_favorite', { defaultValue: 'Save job' })}
                      aria-pressed={savedJobs.has(job.id)}
                      title={savedJobs.has(job.id) ? t('jobBoard.remove_favorite', { defaultValue: 'Remove from favorites' }) : t('jobBoard.add_favorite', { defaultValue: 'Save job' })}
                      style={{ flexShrink: 0 }}
                    >
                      <FavoriteStar filled={savedJobs.has(job.id)} />
                    </button>
                  </div>
                )}
              </article>
            )})}
          </div>
          {loadMoreError && <p className="jb-filter-warning" role="alert">{loadMoreError}</p>}
          {hasMore && (
            <button type="button" className="jb-load-more" onClick={loadMoreJobs} disabled={loadingMore}>
              {loadingMore ? t('jobBoard.loading_more') : t('jobBoard.load_more')}
            </button>
          )}
          </>
        )}
      </main>
    </div>
  )
}
