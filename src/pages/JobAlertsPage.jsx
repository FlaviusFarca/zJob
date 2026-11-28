import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import CustomSelect from '../components/CustomSelect'

const VALID_WORK_MODES = new Set(['on-site', 'hybrid', 'remote'])

function getAlertWorkMode(alert) {
  if (alert.work_mode && VALID_WORK_MODES.has(alert.work_mode)) return alert.work_mode
  if (alert.is_remote) return 'remote'
  return ''
}

function getJobWorkMode(job) {
  if (job.work_mode && VALID_WORK_MODES.has(job.work_mode)) return job.work_mode
  if (job.is_remote) return 'remote'
  return 'on-site'
}

function countMatchingJobs(jobs, criteria) {
  if (!jobs.length) return 0
  const kw = (criteria.keyword || '').trim().toLowerCase()
  const country = criteria.country || ''
  const city = criteria.city || ''
  const mode = getAlertWorkMode(criteria)
  const level = criteria.experience_level || ''

  return jobs.filter((job) => {
    if (mode && getJobWorkMode(job) !== mode) return false
    if (mode !== 'remote') {
      if (country && job.country !== country) return false
      if (city && job.city !== city) return false
    }
    if (level && job.experience_level !== level) return false
    if (kw) {
      const haystack = `${job.title || ''} ${job.description || ''} ${job.companies?.name || ''}`.toLowerCase()
      if (!haystack.includes(kw)) return false
    }
    return true
  }).length
}

function buildSearchUrl(alert) {
  const params = new URLSearchParams()
  if (alert.keyword) params.set('search', alert.keyword)
  if (alert.country) params.set('country', alert.country)
  if (alert.city) params.set('city', alert.city)
  if (alert.experience_level) params.set('experience_level', alert.experience_level)
  const mode = getAlertWorkMode(alert)
  if (mode) params.set('work_mode', mode)
  const qs = params.toString()
  return qs ? `/job-board?${qs}` : '/job-board'
}

export default function JobAlertsPage() {
  const { profile } = useAuth()
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()

  const initialMode = VALID_WORK_MODES.has(searchParams.get('work_mode'))
    ? searchParams.get('work_mode')
    : ''

  const [alerts, setAlerts] = useState([])
  const [activeJobs, setActiveJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  // Form state (shared for create & edit)
  const [editingId, setEditingId] = useState(null)
  const [keyword, setKeyword] = useState(() => searchParams.get('search') || '')
  const [workMode, setWorkMode] = useState(initialMode)
  const [country, setCountry] = useState(() =>
    initialMode === 'remote' ? '' : (searchParams.get('country') || '')
  )
  const [city, setCity] = useState(() =>
    initialMode === 'remote' ? '' : (searchParams.get('city') || '')
  )
  const [experienceLevel, setExperienceLevel] = useState(() => searchParams.get('experience_level') || '')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  useEffect(() => {
    const hasPrefill =
      searchParams.has('search') ||
      searchParams.has('country') ||
      searchParams.has('city') ||
      searchParams.has('work_mode') ||
      searchParams.has('experience_level')
    if (hasPrefill) {
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams])

  useEffect(() => {
    let cancelled = false
    async function fetchActiveJobs() {
      const { data, error } = await supabase
        .from('jobs')
        .select('id, title, description, country, city, is_remote, work_mode, experience_level, companies(name)')
        .eq('status', 'activ')

      if (!cancelled && !error && data) {
        setActiveJobs(data)
      }
    }
    fetchActiveJobs()
    return () => {
      cancelled = true
    }
  }, [])

  const fetchAlerts = useCallback(async () => {
    if (!profile?.id) return
    setLoading(true)
    setErrorMessage('')
    const { data, error } = await supabase
      .from('job_alerts')
      .select('*')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false })

    if (error) {
      setErrorMessage(error.message || t('jobAlerts.load_error', { defaultValue: 'Could not load alerts.' }))
      setAlerts([])
    } else {
      setAlerts(data || [])
    }
    setLoading(false)
  }, [profile?.id, t])

  useEffect(() => {
    fetchAlerts()
  }, [fetchAlerts])

  const availableLocations = useMemo(() => {
    const locs = {}
    activeJobs.forEach((job) => {
      if (!job.country) return
      if (!locs[job.country]) locs[job.country] = new Set()
      if (job.city) locs[job.country].add(job.city)
    })
    const formatted = {}
    Object.keys(locs).forEach((c) => {
      formatted[c] = Array.from(locs[c]).sort()
    })
    return formatted
  }, [activeJobs])

  const sortedCountries = useMemo(() => Object.keys(availableLocations).sort(), [availableLocations])
  const citiesForCountry = useMemo(
    () => (country && availableLocations[country]) || [],
    [country, availableLocations]
  )

  const resetForm = () => {
    setEditingId(null)
    setKeyword('')
    setWorkMode('')
    setCountry('')
    setCity('')
    setExperienceLevel('')
  }

  const startEdit = (alert) => {
    const mode = getAlertWorkMode(alert)
    setEditingId(alert.id)
    setKeyword(alert.keyword || '')
    setWorkMode(mode)
    setCountry(mode === 'remote' ? '' : (alert.country || ''))
    setCity(mode === 'remote' ? '' : (alert.city || ''))
    setExperienceLevel(alert.experience_level || '')
    setErrorMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const canFillFromProfile = Boolean(
    profile?.experience_level || profile?.city || (Array.isArray(profile?.skills) && profile.skills.length > 0)
  )

  const handleFillFromProfile = () => {
    if (!profile) return
    if (!keyword.trim() && Array.isArray(profile.skills) && profile.skills.length > 0) {
      setKeyword(profile.skills[0])
    }
    if (!experienceLevel && profile.experience_level) {
      setExperienceLevel(profile.experience_level)
    }
    if (workMode !== 'remote' && !city && profile.city) {
      const matchedCountry = Object.keys(availableLocations).find((c) =>
        availableLocations[c].some((ct) => ct.toLowerCase() === profile.city.toLowerCase())
      )
      if (matchedCountry) {
        const matchedCity = availableLocations[matchedCountry].find(
          (ct) => ct.toLowerCase() === profile.city.toLowerCase()
        )
        setCountry(matchedCountry)
        setCity(matchedCity || '')
      }
    }
  }

  const isRemoteSelected = workMode === 'remote'
  const isFormEmpty = !keyword.trim() && !experienceLevel && !workMode && !country && !city

  const formPreviewCount = useMemo(() => {
    if (isFormEmpty || !activeJobs.length) return null
    return countMatchingJobs(activeJobs, {
      keyword,
      country,
      city,
      work_mode: workMode || null,
      is_remote: isRemoteSelected,
      experience_level: experienceLevel,
    })
  }, [isFormEmpty, activeJobs, keyword, country, city, workMode, isRemoteSelected, experienceLevel])

  const handleSubmitAlert = async (e) => {
    e.preventDefault()
    if (isFormEmpty || !profile?.id) return

    const basePayload = {
      keyword: keyword.trim() || null,
      country: isRemoteSelected ? null : (country || null),
      city: isRemoteSelected ? null : (city || null),
      is_remote: isRemoteSelected,
      experience_level: experienceLevel || null,
    }
    const fullPayload = { ...basePayload, work_mode: workMode || null }

    const norm = (v) => (v || '').trim().toLowerCase()
    const isDuplicate = alerts.some((a) =>
      a.id !== editingId &&
      norm(a.keyword) === norm(basePayload.keyword) &&
      (a.country || null) === basePayload.country &&
      (a.city || null) === basePayload.city &&
      getAlertWorkMode(a) === (workMode || '') &&
      (a.experience_level || null) === basePayload.experience_level
    )
    if (isDuplicate) {
      setErrorMessage(t('jobAlerts.duplicate_error', { defaultValue: 'This alert already exists.' }))
      return
    }

    setSaving(true)
    setErrorMessage('')

    const saveAlert = async (payload) => {
      if (editingId) {
        return supabase
          .from('job_alerts')
          .update(payload)
          .eq('id', editingId)
          .eq('user_id', profile.id)
      }
      return supabase.from('job_alerts').insert({
        user_id: profile.id,
        ...payload,
      })
    }

    let { error } = await saveAlert(fullPayload)
    if (error && /work_mode/i.test(error.message || '')) {
      ({ error } = await saveAlert(basePayload))
    }
    setSaving(false)

    if (!error) {
      if (editingId) {
        setAlerts((prev) => prev.map((a) => (a.id === editingId ? { ...a, ...fullPayload } : a)))
        resetForm()
      } else {
        resetForm()
        fetchAlerts()
      }
    } else {
      setErrorMessage(
        `${editingId
          ? t('jobAlerts.update_error', { defaultValue: 'Could not update alert' })
          : t('jobAlerts.create_error')}: ${error.message}`
      )
    }
  }

  const handleDeleteAlert = async (id) => {
    setDeletingId(id)
    setErrorMessage('')
    const { error } = await supabase
      .from('job_alerts')
      .delete()
      .eq('id', id)
      .eq('user_id', profile.id)
    if (!error) {
      setAlerts((prev) => prev.filter((a) => a.id !== id))
      if (editingId === id) resetForm()
    } else {
      setErrorMessage(error.message || t('jobAlerts.delete_error', { defaultValue: 'Could not delete alert.' }))
    }
    setDeletingId(null)
  }

  const workModeLabels = {
    'on-site': t('jobBoard.on_site', { defaultValue: 'On-site' }),
    hybrid: t('jobBoard.hybrid', { defaultValue: 'Hybrid' }),
    remote: t('jobBoard.remote', { defaultValue: 'Remote' }),
  }

  const experienceLabels = {
    'fara experienta': t('jobBoard.no_experience', { defaultValue: 'No experience' }),
    entry: t('jobBoard.entry', { defaultValue: 'Entry-level' }),
    mid: t('jobBoard.mid', { defaultValue: 'Mid-level' }),
    senior: t('jobBoard.senior', { defaultValue: 'Senior' }),
    executiv: t('jobBoard.executive', { defaultValue: 'Executive' }),
  }

  const emailAlertsDisabled = profile?.email_preferences?.job_alerts === false

  return (
    <div className="dash-layout alerts-layout">
      <main className="dash-main alerts-page">
        <header className="alerts-page__header">
          <div>
            <div className="applications-page__title-row">
              <h1>{t('jobAlerts.title')}</h1>
              <span className="applications-page__total-pill">{alerts.length}</span>
            </div>
            <p>{t('jobAlerts.intro')}</p>
          </div>
          <div className="alerts-page__header-actions">
            <Link to="/dashboard/settings" className="app-btn app-btn--secondary">
              {t('jobAlerts.email_settings_link', { defaultValue: 'Preferințe email' })}
            </Link>
            <Link to="/job-board" className="app-btn app-btn--primary">
              {t('candidateApplications.explore_jobs', { defaultValue: 'Explorează joburi' })}
            </Link>
          </div>
        </header>

        {emailAlertsDisabled && (
          <div className="alerts-notice" role="status">
            <span>{t('jobAlerts.email_disabled_notice', { defaultValue: 'Notificările pe email pentru alerte sunt dezactivate în setările contului.' })}</span>
            <Link to="/dashboard/settings" className="alerts-notice__link">
              {t('jobAlerts.enable_in_settings', { defaultValue: 'Activează din Setări' })} →
            </Link>
          </div>
        )}

        {errorMessage && (
          <div className="app-alert app-alert--error" role="alert">
            <span>{errorMessage}</span>
            <button
              type="button"
              className="app-alert__close"
              onClick={() => setErrorMessage('')}
              aria-label={t('common.close', { defaultValue: 'Închide mesajul' })}
            >
              ×
            </button>
          </div>
        )}

        {/* Formular creare / editare alertă */}
        <section className="alerts-card">
          <div className="alerts-card__head">
            <h2 className="alerts-card__title">
              {editingId
                ? t('jobAlerts.edit_alert_title', { defaultValue: 'Editează alerta' })
                : t('jobAlerts.new_alert_title', { defaultValue: 'Create a new job alert' })}
            </h2>
            {canFillFromProfile && !editingId && (
              <button
                type="button"
                className="alerts-profile-fill-btn"
                onClick={handleFillFromProfile}
              >
                {t('jobAlerts.fill_from_profile', { defaultValue: 'Preia din profil' })}
              </button>
            )}
          </div>

          <form onSubmit={handleSubmitAlert} className="alerts-form">
            <div className="alerts-form__grid">
              <div className="alerts-field">
                <label htmlFor="alert-keyword">{t('jobAlerts.keyword')}</label>
                <input
                  id="alert-keyword"
                  type="text"
                  placeholder={t('jobAlerts.keyword_placeholder')}
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
              </div>

              <div className="alerts-field">
                <label htmlFor="alert-work-mode">{t('jobAlerts.work_mode', { defaultValue: 'Work mode' })}</label>
                <CustomSelect
                  id="alert-work-mode"
                  name="workMode"
                  value={workMode}
                  onChange={(e) => {
                    const nextMode = e.target.value
                    setWorkMode(nextMode)
                    if (nextMode === 'remote') {
                      setCountry('')
                      setCity('')
                    }
                  }}
                  options={[
                    { value: '', label: t('jobBoard.all_work_modes', { defaultValue: 'All work modes' }) },
                    { value: 'on-site', label: workModeLabels['on-site'] },
                    { value: 'hybrid', label: workModeLabels.hybrid },
                    { value: 'remote', label: workModeLabels.remote },
                  ]}
                />
              </div>

              <div className="alerts-field">
                <label htmlFor="alert-country">{t('jobAlerts.country')}</label>
                <CustomSelect
                  id="alert-country"
                  name="country"
                  value={country}
                  onChange={(e) => { setCountry(e.target.value); setCity('') }}
                  disabled={isRemoteSelected}
                  options={[
                    { value: '', label: t('jobBoard.all_countries', { defaultValue: 'All countries' }) },
                    ...sortedCountries.map((c) => ({ value: c, label: c })),
                  ]}
                />
              </div>

              <div className="alerts-field">
                <label htmlFor="alert-city">{t('jobAlerts.city')}</label>
                <CustomSelect
                  id="alert-city"
                  name="city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  disabled={!country || isRemoteSelected}
                  options={[
                    {
                      value: '',
                      label: !country
                        ? t('jobBoard.choose_country_first', { defaultValue: 'Choose a country first' })
                        : t('jobBoard.all_cities', { defaultValue: 'All cities' }),
                    },
                    ...citiesForCountry.map((c) => ({ value: c, label: c })),
                  ]}
                />
              </div>

              <div className="alerts-field">
                <label htmlFor="alert-level">{t('jobAlerts.level')}</label>
                <CustomSelect
                  id="alert-level"
                  name="experienceLevel"
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value)}
                  options={[
                    { value: '', label: t('jobAlerts.any_level') },
                    { value: 'fara experienta', label: experienceLabels['fara experienta'] },
                    { value: 'entry', label: experienceLabels.entry },
                    { value: 'mid', label: experienceLabels.mid },
                    { value: 'senior', label: experienceLabels.senior },
                    { value: 'executiv', label: experienceLabels.executiv },
                  ]}
                />
              </div>
            </div>

            <div className="alerts-form__footer">
              <div className="alerts-form__footer-left">
                {formPreviewCount !== null && (
                  <span className="alerts-preview-count">
                    {formPreviewCount === 0
                      ? t('jobAlerts.preview_matches_zero', { defaultValue: 'Niciun job activ nu corespunde momentan' })
                      : formPreviewCount === 1
                        ? t('jobAlerts.preview_matches_one', { defaultValue: '1 job activ corespunde acum' })
                        : t('jobAlerts.preview_matches_other', { count: formPreviewCount, defaultValue: `${formPreviewCount} joburi active corespund acum` })}
                  </span>
                )}
              </div>

              <div className="alerts-form__footer-actions">
                {editingId && (
                  <button
                    type="button"
                    className="app-btn app-btn--secondary"
                    onClick={resetForm}
                    disabled={saving}
                  >
                    {t('jobAlerts.cancel_edit', { defaultValue: 'Anulează' })}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving || isFormEmpty}
                  className="alerts-submit-btn"
                >
                  {saving
                    ? t('jobAlerts.saving')
                    : editingId
                      ? t('jobAlerts.save_changes', { defaultValue: 'Salvează modificările' })
                      : `+ ${t('jobAlerts.add_alert')}`}
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* Lista de alerte */}
        <section className="alerts-list-section">
          <div className="applications-group__header">
            <h2>{t('jobAlerts.your_alerts')}</h2>
            <span className="applications-group__count">{alerts.length}</span>
          </div>

          {loading ? (
            <div className="applications-list" aria-busy="true" aria-label={t('jobAlerts.loading')}>
              {[1, 2].map((n) => (
                <div key={n} className="app-card-skeleton alert-item-skeleton" aria-hidden="true" />
              ))}
            </div>
          ) : alerts.length === 0 ? (
            <div className="applications-empty">
              <h2>{t('jobAlerts.empty_title', { defaultValue: 'No active alerts yet' })}</h2>
              <p>{t('jobAlerts.empty')}</p>
            </div>
          ) : (
            <div className="alerts-list">
              {alerts.map((alert) => {
                const searchUrl = buildSearchUrl(alert)
                const matchCount = countMatchingJobs(activeJobs, alert)
                const isEditingThis = editingId === alert.id
                const alertMode = getAlertWorkMode(alert)
                const modeLabel = alertMode ? (workModeLabels[alertMode] || alertMode) : ''
                const criteriaParts = [
                  alert.keyword,
                  modeLabel,
                  [alert.city, alert.country].filter(Boolean).join(', '),
                  alert.experience_level ? (experienceLabels[alert.experience_level] || alert.experience_level) : '',
                ].filter(Boolean)

                return (
                  <article
                    key={alert.id}
                    className={`alert-item ${isEditingThis ? 'alert-item--editing' : ''}`}
                  >
                    <div className="alert-item__main">
                      <div className="alert-item__title-row">
                        <strong className="alert-item__summary">
                          {criteriaParts.length > 0
                            ? criteriaParts.join(' · ')
                            : t('jobAlerts.all_criteria', { defaultValue: 'Toate joburile active' })}
                        </strong>
                        <span className={`alert-item__match-count ${matchCount > 0 ? 'has-matches' : ''}`}>
                          {matchCount === 0
                            ? t('jobAlerts.matching_count_zero', { defaultValue: 'Niciun job activ momentan' })
                            : matchCount === 1
                              ? t('jobAlerts.matching_count_one', { defaultValue: '1 job activ' })
                              : t('jobAlerts.matching_count_other', { count: matchCount, defaultValue: `${matchCount} joburi active` })}
                        </span>
                      </div>

                      <div className="alert-item__tags">
                        {alert.keyword && <span className="alert-tag alert-tag--keyword">{alert.keyword}</span>}
                        {modeLabel && (
                          <span className={`alert-tag ${alertMode === 'remote' ? 'alert-tag--remote' : ''}`}>
                            {modeLabel}
                          </span>
                        )}
                        {(alert.city || alert.country) && (
                          <span className="alert-tag">{[alert.city, alert.country].filter(Boolean).join(', ')}</span>
                        )}
                        {alert.experience_level && (
                          <span className="alert-tag">{experienceLabels[alert.experience_level] || alert.experience_level}</span>
                        )}
                      </div>
                    </div>

                    <div className="alert-item__actions">
                      <Link to={searchUrl} className="alert-item__view-link">
                        {t('jobAlerts.view_matching', { defaultValue: 'Vezi joburi' })} →
                      </Link>
                      <button
                        type="button"
                        onClick={() => startEdit(alert)}
                        className="alert-item__edit-btn"
                        aria-label={t('jobAlerts.edit_alert', { defaultValue: 'Editează alerta' })}
                      >
                        {t('common.edit', { defaultValue: 'Edit' })}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAlert(alert.id)}
                        className="alert-item__delete"
                        disabled={deletingId === alert.id}
                        title={t('jobAlerts.delete_alert')}
                        aria-label={t('jobAlerts.delete_alert')}
                      >
                        ×
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
