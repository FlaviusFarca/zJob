import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'

export default function JobAlertsPage() {
  const { profile } = useAuth()
  const { t } = useTranslation()
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [availableLocations, setAvailableLocations] = useState({})

  // Form state
  const [keyword, setKeyword] = useState('')
  const [country, setCountry] = useState('')
  const [city, setCity] = useState('')
  const [isRemote, setIsRemote] = useState(false)
  const [experienceLevel, setExperienceLevel] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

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
        Object.keys(locs).forEach(c => {
          formatted[c] = Array.from(locs[c]).sort()
        })
        setAvailableLocations(formatted)
      }
    }
    fetchLocations()
  }, [])

  useEffect(() => {
    if (!profile?.id) return
    fetchAlerts()
  }, [profile?.id])

  const fetchAlerts = async () => {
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
  }

  const isFormEmpty = !keyword.trim() && !experienceLevel && !isRemote && !country && !city

  const handleAddAlert = async (e) => {
    e.preventDefault()
    if (isFormEmpty || !profile?.id) return

    const newAlert = {
      keyword: keyword.trim() || null,
      country: country || null,
      city: city || null,
      is_remote: isRemote,
      experience_level: experienceLevel || null,
    }

    const norm = (v) => (v || '').trim().toLowerCase()
    const isDuplicate = alerts.some(a =>
      norm(a.keyword) === norm(newAlert.keyword) &&
      (a.country || null) === newAlert.country &&
      (a.city || null) === newAlert.city &&
      Boolean(a.is_remote) === Boolean(newAlert.is_remote) &&
      (a.experience_level || null) === newAlert.experience_level
    )
    if (isDuplicate) {
      setErrorMessage(t('jobAlerts.duplicate_error', { defaultValue: 'This alert already exists.' }))
      return
    }

    setSaving(true)
    setErrorMessage('')
    const { error } = await supabase.from('job_alerts').insert({
      user_id: profile.id,
      ...newAlert,
    })
    setSaving(false)

    if (!error) {
      setKeyword('')
      setCountry('')
      setCity('')
      setIsRemote(false)
      setExperienceLevel('')
      fetchAlerts()
    } else {
      setErrorMessage(`${t('jobAlerts.create_error')}: ${error.message}`)
    }
  }

  const handleDeleteAlert = async (id) => {
    setDeletingId(id)
    setErrorMessage('')
    const { error } = await supabase.from('job_alerts').delete().eq('id', id)
    if (!error) {
      setAlerts(prev => prev.filter(a => a.id !== id))
    } else {
      setErrorMessage(error.message || t('jobAlerts.delete_error', { defaultValue: 'Could not delete alert.' }))
    }
    setDeletingId(null)
  }

  const sortedCountries = useMemo(() => Object.keys(availableLocations).sort(), [availableLocations])
  const citiesForCountry = useMemo(() => (country && availableLocations[country]) || [], [country, availableLocations])

  const experienceLabels = {
    'fara experienta': t('jobBoard.no_experience', { defaultValue: 'No experience' }),
    entry: t('jobBoard.entry', { defaultValue: 'Entry-level' }),
    mid: t('jobBoard.mid', { defaultValue: 'Mid-level' }),
    senior: t('jobBoard.senior', { defaultValue: 'Senior' }),
    executiv: t('jobBoard.executive', { defaultValue: 'Executive' }),
  }

  return (
    <div className="dash-layout alerts-layout">
      <main className="dash-main alerts-page">
        <div className="alerts-page__header">
          <div>
            <h1>{t('jobAlerts.title')}</h1>
            <p>{t('jobAlerts.intro')}</p>
          </div>
          <div className="applications-page__count">
            <strong>{alerts.length}</strong>
            <span>{t('jobAlerts.active_label', { defaultValue: 'active alerts' })}</span>
          </div>
        </div>

        {errorMessage && (
          <p className="jb-filter-warning" role="alert">{errorMessage}</p>
        )}

        {/* Formular creare alertă */}
        <section className="alerts-card">
          <h2 className="alerts-card__title">{t('jobAlerts.new_alert_title', { defaultValue: 'Create a new job alert' })}</h2>
          <form onSubmit={handleAddAlert} className="alerts-form">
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
                <label htmlFor="alert-country">{t('jobAlerts.country')}</label>
                <select
                  id="alert-country"
                  value={country}
                  onChange={(e) => { setCountry(e.target.value); setCity('') }}
                  disabled={isRemote}
                >
                  <option value="">{t('jobBoard.all_countries', { defaultValue: 'All countries' })}</option>
                  {sortedCountries.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="alerts-field">
                <label htmlFor="alert-city">{t('jobAlerts.city')}</label>
                <select
                  id="alert-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  disabled={!country}
                >
                  <option value="">
                    {!country
                      ? t('jobBoard.choose_country_first', { defaultValue: 'Choose a country first' })
                      : t('jobBoard.all_cities', { defaultValue: 'All cities' })}
                  </option>
                  {citiesForCountry.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="alerts-field">
                <label htmlFor="alert-level">{t('jobAlerts.level')}</label>
                <select
                  id="alert-level"
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value)}
                >
                  <option value="">{t('jobAlerts.any_level')}</option>
                  <option value="fara experienta">{experienceLabels['fara experienta']}</option>
                  <option value="entry">{experienceLabels.entry}</option>
                  <option value="mid">{experienceLabels.mid}</option>
                  <option value="senior">{experienceLabels.senior}</option>
                  <option value="executiv">{experienceLabels.executiv}</option>
                </select>
              </div>
            </div>

            <div className="alerts-form__footer">
              <label htmlFor="remote_chk" className="alerts-checkbox">
                <input
                  type="checkbox"
                  id="remote_chk"
                  checked={isRemote}
                  onChange={(e) => {
                    const checked = e.target.checked
                    setIsRemote(checked)
                    if (checked) { setCountry(''); setCity('') }
                  }}
                />
                <span>{t('jobAlerts.remote_only')}</span>
              </label>

              <button
                type="submit"
                disabled={saving || isFormEmpty}
                className="alerts-submit-btn"
              >
                {saving ? t('jobAlerts.saving') : `+ ${t('jobAlerts.add_alert')}`}
              </button>
            </div>
          </form>
        </section>

        {/* Lista de alerte */}
        <section className="alerts-list-section">
          <div className="applications-group__header">
            <h2>{t('jobAlerts.your_alerts')}</h2>
            <span>{alerts.length}</span>
          </div>

          {loading ? (
            <div className="applications-list">
              {[1, 2].map(n => <div key={n} className="application-card-skeleton" />)}
            </div>
          ) : alerts.length === 0 ? (
            <div className="applications-empty">
              <span className="applications-empty__mark" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
              </span>
              <h3>{t('jobAlerts.empty_title', { defaultValue: 'No active alerts yet' })}</h3>
              <p>{t('jobAlerts.empty')}</p>
            </div>
          ) : (
            <div className="alerts-list">
              {alerts.map(alert => {
                const params = new URLSearchParams()
                if (alert.keyword) params.set('search', alert.keyword)
                if (alert.country) params.set('country', alert.country)
                if (alert.city) params.set('city', alert.city)
                if (alert.experience_level) params.set('experience_level', alert.experience_level)
                if (alert.is_remote) params.set('work_mode', 'remote')
                const qs = params.toString()
                const searchUrl = qs ? `/job-board?${qs}` : '/job-board'

                return (
                  <div key={alert.id} className="alert-item">
                    <div className="alert-item__left">
                      <div className="alert-item__icon" aria-hidden="true">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                        </svg>
                      </div>
                      <div className="alert-item__tags">
                        {alert.keyword && <span className="alert-tag alert-tag--keyword">{alert.keyword}</span>}
                        {(alert.city || alert.country) && (
                          <span className="alert-tag">{[alert.city, alert.country].filter(Boolean).join(', ')}</span>
                        )}
                        {alert.experience_level && (
                          <span className="alert-tag">{experienceLabels[alert.experience_level] || alert.experience_level}</span>
                        )}
                        {alert.is_remote && <span className="alert-tag alert-tag--remote">Remote</span>}
                      </div>
                    </div>

                    <div className="alert-item__actions">
                      <Link to={searchUrl} className="alert-item__view-link">
                        {t('jobAlerts.view_matching', { defaultValue: 'Matching jobs' })} →
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteAlert(alert.id)}
                        className="alert-item__delete"
                        disabled={deletingId === alert.id}
                        title={t('jobAlerts.delete_alert')}
                        aria-label={t('jobAlerts.delete_alert')}
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M18 6 6 18" />
                          <path d="m6 6 12 12" />
                        </svg>
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
