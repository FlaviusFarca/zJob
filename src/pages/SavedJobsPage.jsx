import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../lib/AuthProvider'
import FavoriteStar from '../components/FavoriteStar'
import CustomSelect from '../components/CustomSelect'
import { useTranslation } from 'react-i18next'
import { isDigitalProfileComplete } from '../lib/profileValidation'

function getCompanyInitials(name) {
  if (!name) return '?'
  const words = name.trim().split(/\s+/)
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

export default function SavedJobsPage() {
  const { profile } = useAuth()
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const locale = i18n.resolvedLanguage?.startsWith('en') ? 'en-GB' : 'ro-RO'

  const [jobs, setJobs] = useState([])
  const [appliedJobs, setAppliedJobs] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [unsavingId, setUnsavingId] = useState(null)
  const [applyingJobId, setApplyingJobId] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [sortOrder, setSortOrder] = useState('recent')

  useEffect(() => {
    if (!profile?.id) return
    fetchSavedJobs()
  }, [profile?.id])

  async function fetchSavedJobs() {
    setLoading(true)
    setErrorMessage('')

    const [savedRes, appsRes] = await Promise.all([
      supabase
        .from('saved_jobs')
        .select(`
          job_id,
          created_at,
          jobs:job_id (
            id, title, city, country, is_remote, work_mode, experience_level, job_type, salary_min, salary_max, status,
            companies:company_id (name)
          )
        `)
        .eq('candidate_id', profile.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('applications')
        .select('job_id')
        .eq('candidate_id', profile.id),
    ])

    if (savedRes.error) {
      setErrorMessage(savedRes.error.message || t('savedJobs.load_error', { defaultValue: 'Could not load saved jobs.' }))
      setJobs([])
    } else if (savedRes.data) {
      const formattedJobs = savedRes.data
        .filter(item => item.jobs !== null)
        .map(item => ({
          ...item.jobs,
          saved_at: item.created_at,
        }))
      setJobs(formattedJobs)
    }

    if (!appsRes.error && appsRes.data) {
      setAppliedJobs(new Set(appsRes.data.map(a => a.job_id)))
    }

    setLoading(false)
  }

  const handleUnsave = async (e, jobId) => {
    e.preventDefault()
    e.stopPropagation()
    if (!profile?.id || unsavingId === jobId) return

    setUnsavingId(jobId)
    setErrorMessage('')
    const { error } = await supabase
      .from('saved_jobs')
      .delete()
      .match({ candidate_id: profile.id, job_id: jobId })

    if (!error) {
      setJobs(prev => prev.filter(j => j.id !== jobId))
    } else {
      setErrorMessage(error.message || t('jobBoard.save_error'))
    }
    setUnsavingId(null)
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
    setErrorMessage('')
    try {
      const { error } = await supabase
        .from('applications')
        .insert({
          job_id: jobId,
          candidate_id: profile.id,
          cover_letter: '',
          cv_type: 'digital',
          status: 'noua',
        })
      if (error) throw error
      setAppliedJobs(prev => new Set([...prev, jobId]))
    } catch (err) {
      setErrorMessage(err.message || t('savedJobs.apply_error', { defaultValue: 'Could not submit application.' }))
    } finally {
      setApplyingJobId(null)
    }
  }

  const experienceLabels = {
    'fara experienta': t('jobBoard.no_experience'),
    entry: t('jobBoard.entry'),
    mid: t('jobBoard.mid'),
    senior: t('jobBoard.senior'),
    executiv: t('jobBoard.executive'),
  }

  const visibleJobs = useMemo(() => {
    return jobs
      .filter(job => {
        if (!searchQuery.trim()) return true
        const q = searchQuery.toLowerCase()
        const title = job.title?.toLowerCase() || ''
        const company = job.companies?.name?.toLowerCase() || ''
        return title.includes(q) || company.includes(q)
      })
      .sort((a, b) => {
        if (sortOrder === 'salary_desc') {
          return (b.salary_max || b.salary_min || 0) - (a.salary_max || a.salary_min || 0)
        }
        return new Date(b.saved_at) - new Date(a.saved_at)
      })
  }, [jobs, searchQuery, sortOrder])

  return (
    <div className="dash-layout saved-jobs-layout">
      <main className="dash-main saved-jobs-page">
        <div className="saved-jobs-page__header">
          <div>
            <h1>{t('savedJobs.title')}</h1>
            <p>{t('savedJobs.intro', { defaultValue: 'Keep track of the roles you want to revisit or apply to later.' })}</p>
          </div>
          <div className="applications-page__count">
            <strong>{jobs.length}</strong>
            <span>{t('savedJobs.saved_label', { defaultValue: 'saved jobs' })}</span>
          </div>
        </div>

        {errorMessage && (
          <p className="jb-filter-warning" role="alert">{errorMessage}</p>
        )}

        {!loading && jobs.length > 0 && (
          <div className="saved-jobs-toolbar">
            <input
              type="search"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={t('candidateApplications.search_placeholder', { defaultValue: 'Search role or company...' })}
              className="applications-search"
              aria-label={t('candidateApplications.search_placeholder', { defaultValue: 'Search role or company...' })}
            />
            <CustomSelect
              value={sortOrder}
              onChange={e => setSortOrder(e.target.value)}
              className="custom-select--sort"
              aria-label={t('jobBoard.sort_by', { defaultValue: 'Sort by' })}
              options={[
                { value: 'recent', label: t('savedJobs.sort_recent', { defaultValue: 'Saved: Most recent' }) },
                { value: 'salary_desc', label: t('jobBoard.sort_salary_desc', { defaultValue: 'Highest salary' }) },
              ]}
            />
          </div>
        )}

        {loading ? (
          <div className="applications-list" aria-busy="true">
            {[1, 2, 3].map(n => (
              <div key={n} className="application-card-skeleton" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="applications-empty">
            <span className="applications-empty__mark" aria-hidden="true">
              <FavoriteStar size={22} />
            </span>
            <h2>{t('savedJobs.empty_title')}</h2>
            <p>{t('savedJobs.empty_copy')}</p>
            <Link to="/job-board" className="applications-empty__action">
              {t('savedJobs.browse_jobs')} <span aria-hidden="true">→</span>
            </Link>
          </div>
        ) : visibleJobs.length === 0 ? (
          <div className="applications-empty">
            <h2>{t('candidateApplications.no_filter_results', { defaultValue: 'No matching jobs' })}</h2>
            <button
              type="button"
              className="applications-empty__action"
              onClick={() => setSearchQuery('')}
            >
              {t('jobBoard.reset_filters', { defaultValue: 'Reset filters' })}
            </button>
          </div>
        ) : (
          <div className="saved-jobs-list">
            {visibleJobs.map(job => {
              const isInactive = job.status !== 'activ'
              const alreadyApplied = appliedJobs.has(job.id)
              const workMode = job.work_mode === 'hybrid'
                ? t('jobBoard.hybrid')
                : job.work_mode === 'remote' || job.is_remote
                  ? t('jobBoard.remote')
                  : t('jobBoard.on_site')
              const location = [job.city, job.country].filter(Boolean).join(', ')
                || (job.work_mode === 'remote' || job.is_remote ? t('jobBoard.anywhere') : t('jobBoard.location_unspecified'))

              return (
                <article key={job.id} className={`saved-job-card ${isInactive ? 'saved-job-card--inactive' : ''}`}>
                  <Link to={`/job-board/${job.id}`} className="saved-job-card__main">
                    <div className="saved-job-card__avatar" aria-hidden="true">
                      {getCompanyInitials(job.companies?.name)}
                    </div>

                    <div className="saved-job-card__body">
                      <div className="saved-job-card__title-row">
                        <h2 className="saved-job-card__title">{job.title}</h2>
                        {isInactive && (
                          <span className="saved-job-card__inactive-badge">
                            {t('savedJobs.inactive')}
                          </span>
                        )}
                      </div>

                      <div className="saved-job-card__company">{job.companies?.name}</div>

                      <div className="saved-job-card__meta">
                        <span className="saved-job-card__mode-badge">{workMode}</span>
                        <span>{location}</span>
                        {job.experience_level && (
                          <>
                            <span className="application-card__dot" aria-hidden="true">•</span>
                            <span>{experienceLabels[job.experience_level] || job.experience_level}</span>
                          </>
                        )}
                        {job.job_type && (
                          <>
                            <span className="application-card__dot" aria-hidden="true">•</span>
                            <span>{t(`jobTypes.${job.job_type}`, { defaultValue: job.job_type })}</span>
                          </>
                        )}
                        {job.saved_at && (
                          <>
                            <span className="application-card__dot" aria-hidden="true">•</span>
                            <span>
                              {t('savedJobs.saved_on', {
                                date: new Date(job.saved_at).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }),
                                defaultValue: `Saved ${new Date(job.saved_at).toLocaleDateString(locale)}`,
                              })}
                            </span>
                          </>
                        )}
                      </div>

                      {(job.salary_min || job.salary_max) && (
                        <div className="saved-job-card__salary">
                          <span className="saved-job-card__salary-dot" aria-hidden="true" />
                          {job.salary_min && job.salary_max
                            ? `${job.salary_min.toLocaleString(locale)} – ${job.salary_max.toLocaleString(locale)} RON`
                            : job.salary_min
                              ? `${t('jobBoard.from')} ${job.salary_min.toLocaleString(locale)} RON`
                              : `${t('jobBoard.up_to')} ${job.salary_max.toLocaleString(locale)} RON`}
                        </div>
                      )}
                    </div>
                  </Link>

                  <div className="saved-job-card__actions">
                    <button
                      type="button"
                      onClick={(e) => handleUnsave(e, job.id)}
                      disabled={unsavingId === job.id}
                      className="saved-job-card__star-btn"
                      aria-label={t('jobDetail.remove_saved')}
                      title={t('jobDetail.remove_saved')}
                    >
                      <FavoriteStar filled />
                    </button>

                    <button
                      type="button"
                      disabled={isInactive || alreadyApplied || applyingJobId === job.id}
                      onClick={(e) => handleQuickApply(e, job.id)}
                      className={`saved-job-card__apply-btn ${alreadyApplied ? 'saved-job-card__apply-btn--applied' : ''}`}
                    >
                      {applyingJobId === job.id
                        ? t('jobBoard.applying')
                        : alreadyApplied
                          ? t('jobBoard.applied')
                          : t('jobBoard.apply_quick')}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
