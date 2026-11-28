import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../lib/AuthProvider'
import { getCompanyInitials } from '../lib/companyInitials'
import {
  formatExperienceLevel,
  formatJobLocation,
  formatJobSalary,
  formatJobType,
  formatShortDate,
  formatWorkMode,
  getLocaleTag,
  parseFormattedBlocks,
} from '../lib/jobFormatting'
import FavoriteStar from '../components/FavoriteStar'
import { useDocumentMeta } from '../lib/useDocumentMeta'
import { useTranslation } from 'react-i18next'

export default function CompanyPublicPage() {
  const { id } = useParams()
  const { profile } = useAuth()
  const { t, i18n } = useTranslation()
  const locale = getLocaleTag(i18n)

  const [company, setCompany] = useState(null)
  const [jobs, setJobs] = useState([])
  const [appliedJobIds, setAppliedJobIds] = useState(new Set())
  const [savedJobIds, setSavedJobIds] = useState(new Set())
  const [savingJobId, setSavingJobId] = useState(null)
  const [saveError, setSaveError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)

  useDocumentMeta({
    title: company ? `${company.name} — zJob` : undefined,
    description: company?.description ? company.description.replace(/\s+/g, ' ').slice(0, 155) : undefined,
  })

  useEffect(() => {
    if (!id) return
    let mounted = true
    setLoading(true)
    setSearchQuery('')
    setSaveError('')

    async function fetchCompanyAndJobs() {
      const requests = [
        supabase
          .from('companies')
          .select('id, name, address, website, description, domain, is_domain_verified, status')
          .eq('id', id)
          .single(),
        supabase
          .from('jobs')
          .select('id, title, city, country, work_mode, is_remote, job_type, experience_level, salary_min, salary_max, created_at')
          .eq('company_id', id)
          .eq('status', 'activ')
          .order('created_at', { ascending: false }),
      ]

      if (profile?.id && profile.role === 'candidat') {
        requests.push(
          supabase.from('applications').select('job_id').eq('candidate_id', profile.id),
          supabase.from('saved_jobs').select('job_id').eq('candidate_id', profile.id)
        )
      }

      const [compRes, jobsRes, appsRes, savedRes] = await Promise.all(requests)
      if (!mounted) return

      setCompany(compRes.error ? null : compRes.data)
      setJobs(jobsRes.error ? [] : jobsRes.data || [])
      if (appsRes && !appsRes.error && appsRes.data) {
        setAppliedJobIds(new Set(appsRes.data.map((a) => a.job_id)))
      } else {
        setAppliedJobIds(new Set())
      }
      if (savedRes && !savedRes.error && savedRes.data) {
        setSavedJobIds(new Set(savedRes.data.map((s) => s.job_id)))
      } else {
        setSavedJobIds(new Set())
      }
      setLoading(false)
    }

    fetchCompanyAndJobs()
    return () => {
      mounted = false
    }
  }, [id, profile?.id, profile?.role])

  const handleToggleSave = useCallback(
    async (e, jobId) => {
      e.preventDefault()
      e.stopPropagation()
      if (!profile?.id || profile.role !== 'candidat' || savingJobId === jobId) return

      setSavingJobId(jobId)
      setSaveError('')
      const currentlySaved = savedJobIds.has(jobId)

      const { error } = currentlySaved
        ? await supabase
            .from('saved_jobs')
            .delete()
            .match({ candidate_id: profile.id, job_id: jobId })
        : await supabase
            .from('saved_jobs')
            .insert({ candidate_id: profile.id, job_id: jobId })

      if (error) {
        setSaveError(t('jobDetail.save_error'))
      } else {
        setSavedJobIds((prev) => {
          const next = new Set(prev)
          if (currentlySaved) next.delete(jobId)
          else next.add(jobId)
          return next
        })
      }
      setSavingJobId(null)
    },
    [profile?.id, profile?.role, savingJobId, savedJobIds, t]
  )

  const showSearch = jobs.length > 4

  const visibleJobs = useMemo(() => {
    if (!showSearch || !searchQuery.trim()) return jobs
    const q = searchQuery.trim().toLowerCase()
    return jobs.filter((job) => {
      const title = job.title?.toLowerCase() || ''
      const city = job.city?.toLowerCase() || ''
      const country = job.country?.toLowerCase() || ''
      const { label: modeLabel } = formatWorkMode(job, t)
      const typeLabel = formatJobType(job.job_type, t).toLowerCase()
      return (
        title.includes(q) ||
        city.includes(q) ||
        country.includes(q) ||
        modeLabel.toLowerCase().includes(q) ||
        typeLabel.includes(q)
      )
    })
  }, [jobs, showSearch, searchQuery, t])

  const descriptionBlocks = useMemo(
    () => parseFormattedBlocks(company?.description),
    [company?.description]
  )

  if (loading) {
    return (
      <div className="dash-layout company-public-layout">
        <main className="dash-main company-public-page" aria-busy="true">
          <div className="job-detail-skeleton-back" aria-hidden="true" />
          <div className="app-card-skeleton company-skeleton-header" aria-hidden="true" />
          <div className="saved-jobs-list">
            <div className="app-card-skeleton" aria-hidden="true" />
            <div className="app-card-skeleton" aria-hidden="true" />
          </div>
        </main>
      </div>
    )
  }

  if (!company) {
    return (
      <div className="dash-layout company-public-layout">
        <main className="dash-main company-public-page">
          <div className="saved-jobs-empty">
            <div className="saved-jobs-empty__icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 21h18" />
                <path d="M5 21V7l8-4v18" />
                <path d="M19 21V11l-6-4" />
              </svg>
            </div>
            <h2>{t('companyPublic.not_found')}</h2>
            <Link to="/job-board" className="app-btn app-btn--secondary">
              <span aria-hidden="true">←</span> {t('jobDetail.back')}
            </Link>
          </div>
        </main>
      </div>
    )
  }

  const normalizedWebsite = company.website
    ? /^https?:\/\//i.test(company.website)
      ? company.website
      : `https://${company.website}`
    : null

  return (
    <div className="dash-layout company-public-layout">
      <main className="dash-main company-public-page">
        <nav className="company-public__nav" aria-label={t('jobDetail.back')}>
          <Link to="/job-board" className="page-back-link">
            <span aria-hidden="true">←</span>
            <span>{t('jobDetail.back')}</span>
          </Link>
        </nav>

        {/* Company Header Card */}
        <section className="company-header-card">
          <div className="company-header-card__top">
            <div className="company-header-card__identity">
              <div className="company-header-card__avatar" aria-hidden="true">
                {company.logo_url ? (
                  <img
                    src={company.logo_url}
                    alt=""
                    className="saved-job-card__avatar-img"
                    loading="lazy"
                  />
                ) : (
                  getCompanyInitials(company.name)
                )}
              </div>

              <div className="company-header-card__heading">
                <div className="company-header-card__title-row">
                  <h1>{company.name}</h1>
                  {company.is_domain_verified && (
                    <span className="company-verified-pill">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                      <span>{t('companyPublic.verified_domain')}</span>
                    </span>
                  )}
                </div>

                {company.address && (
                  <p className="company-header-card__address">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                    <span>{company.address}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="company-header-card__aside">
              <span className="company-open-count-pill">
                {t('companyPublic.open_roles_badge', { count: jobs.length })}
              </span>

              {normalizedWebsite && (
                <a
                  href={normalizedWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="app-btn app-btn--secondary company-website-btn"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                    <path d="M2 12h20" />
                  </svg>
                  <span>{t('companyPublic.visit_website')}</span>
                  <span aria-hidden="true">↗</span>
                </a>
              )}
            </div>
          </div>

          {descriptionBlocks.length > 0 && (
            <div className="company-header-card__about">
              <h2>{t('companyPublic.about_title')}</h2>
              <div className="job-detail-prose">
                {descriptionBlocks.map((block, idx) => {
                  if (block.type === 'heading') {
                    return (
                      <h3 key={idx} className="job-detail-prose__subheading">
                        {block.text}
                      </h3>
                    )
                  }
                  if (block.type === 'list') {
                    return (
                      <ul key={idx} className="job-detail-prose__list">
                        {block.items.map((item, itemIdx) => (
                          <li key={itemIdx}>{item}</li>
                        ))}
                      </ul>
                    )
                  }
                  return (
                    <p key={idx} className="job-detail-prose__p">
                      {block.text}
                    </p>
                  )
                })}
              </div>
            </div>
          )}
        </section>

        {/* Open Positions Section */}
        <section className="company-positions">
          <div className="company-positions__header">
            <div className="applications-page__title-row">
              <h2>{t('companyPublic.open_roles_heading')}</h2>
              <span className="applications-page__total-pill">{jobs.length}</span>
            </div>

            {showSearch && (
              <div className="applications-search-wrap company-positions__search">
                <svg
                  className="applications-search-wrap__icon"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('companyPublic.search_placeholder')}
                  className="applications-search-input"
                  aria-label={t('companyPublic.search_placeholder')}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="applications-search-wrap__clear"
                    onClick={() => setSearchQuery('')}
                    aria-label={t('common.clear_search')}
                  >
                    ×
                  </button>
                )}
              </div>
            )}
          </div>

          {saveError && (
            <div className="app-alert app-alert--error" role="alert">
              <span>{saveError}</span>
              <button
                type="button"
                className="app-alert__close"
                onClick={() => setSaveError('')}
                aria-label={t('common.close')}
              >
                ×
              </button>
            </div>
          )}

          {jobs.length === 0 ? (
            <div className="saved-jobs-empty">
              <div className="saved-jobs-empty__icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="7" width="20" height="14" rx="2" />
                  <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
                </svg>
              </div>
              <h2>{t('companyPublic.open_roles_heading')}</h2>
              <p>{t('companyPublic.no_open_roles')}</p>
              <Link to="/job-board" className="app-btn app-btn--secondary">
                {t('companyPublic.explore_all_jobs')} <span aria-hidden="true">→</span>
              </Link>
            </div>
          ) : visibleJobs.length === 0 ? (
            <div className="saved-jobs-empty">
              <div className="saved-jobs-empty__icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
              </div>
              <h2>{t('companyPublic.no_search_results')}</h2>
              <button
                type="button"
                className="app-btn app-btn--secondary"
                onClick={() => setSearchQuery('')}
              >
                {t('jobBoard.reset_filters')}
              </button>
            </div>
          ) : (
            <div className="saved-jobs-list">
              {visibleJobs.map((job) => {
                const isCandidate = profile?.role === 'candidat'
                const alreadyApplied = isCandidate && appliedJobIds.has(job.id)
                const isSaved = isCandidate && savedJobIds.has(job.id)
                const { label: workModeLabel } = formatWorkMode(job, t)
                const locationLabel = formatJobLocation(job, t)
                const experienceLabel = formatExperienceLevel(job.experience_level, t)
                const jobTypeLabel = formatJobType(job.job_type, t)
                const salaryText = formatJobSalary(job, locale, t)
                const postedLabel = formatShortDate(job.created_at, locale)
                const saveTooltip = isSaved ? t('jobDetail.remove_saved') : t('jobDetail.save_job')

                return (
                  <article key={job.id} className="company-job-card">
                    <div className="company-job-card__main">
                      <div className="company-job-card__title-row">
                        <h3 className="company-job-card__title">
                          <Link to={`/job-board/${job.id}`} className="company-job-card__title-link">
                            {job.title}
                          </Link>
                        </h3>

                        {alreadyApplied && (
                          <span className="saved-job-card__status-badge saved-job-card__status-badge--applied">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M20 6 9 17l-5-5" />
                            </svg>
                            <span>{t('savedJobs.applied_badge')}</span>
                          </span>
                        )}
                      </div>

                      <div className="saved-job-card__attributes">
                        <span className="saved-job-chip saved-job-chip--mode">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="2" y="3" width="20" height="14" rx="2" />
                            <path d="M8 21h8" />
                            <path d="M12 17v4" />
                          </svg>
                          <span>{workModeLabel}</span>
                        </span>

                        <span className="saved-job-chip">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                            <circle cx="12" cy="10" r="3" />
                          </svg>
                          <span>{locationLabel}</span>
                        </span>

                        {experienceLabel && (
                          <span className="saved-job-chip">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <rect x="2" y="7" width="20" height="14" rx="2" />
                              <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
                            </svg>
                            <span>{experienceLabel}</span>
                          </span>
                        )}

                        {jobTypeLabel && (
                          <span className="saved-job-chip">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <circle cx="12" cy="12" r="10" />
                              <polyline points="12 6 12 12 16 14" />
                            </svg>
                            <span>{jobTypeLabel}</span>
                          </span>
                        )}
                      </div>

                      {postedLabel && (
                        <p className="saved-job-card__saved-at">
                          {t('jobDetail.posted_on', { date: postedLabel })}
                        </p>
                      )}
                    </div>

                    <div className="company-job-card__aside">
                      {salaryText && <div className="saved-job-card__salary">{salaryText}</div>}

                      <div className="company-job-card__action-row">
                        <span className="company-job-card__view-cue" aria-hidden="true">
                          {t('companyPublic.view_role')} <span>→</span>
                        </span>

                        {isCandidate && (
                          <button
                            type="button"
                            onClick={(e) => handleToggleSave(e, job.id)}
                            disabled={savingJobId === job.id}
                            className={`company-job-card__star-btn ${isSaved ? 'is-saved' : ''}`}
                            aria-label={saveTooltip}
                            aria-pressed={isSaved}
                            title={saveTooltip}
                            data-tooltip={saveTooltip}
                          >
                            <FavoriteStar size={18} filled={isSaved} />
                          </button>
                        )}
                      </div>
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
