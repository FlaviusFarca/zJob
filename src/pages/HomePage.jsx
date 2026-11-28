import './home.css'
import { useState, useEffect, useMemo, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import CompanyAvatar from '../components/CompanyAvatar'
import JobMetaChips from '../components/JobMetaChips'
import { formatJobSalary, getLocaleTag } from '../lib/jobFormatting'

const QUICK_CHIPS = [
  { labelKey: 'jobBoard.remote', fallback: 'Remote', to: '/job-board?work_mode=remote' },
  { labelKey: 'jobBoard.hybrid', fallback: 'Hybrid', to: '/job-board?work_mode=hybrid' },
  { labelKey: 'jobBoard.entry', fallback: 'Entry-level', to: '/job-board?experience_level=entry' },
  { label: 'Frontend', to: '/job-board?search=Frontend' },
  { label: 'Cluj-Napoca', to: '/job-board?city=Cluj-Napoca' },
]

const IS_PROD = import.meta.env.PROD
const isTestJob = (job) => /\[test|\(test data\)/i.test(`${job.title || ''} ${job.companies?.name || ''}`)

function formatRelativeTime(dateString, locale, t) {
  if (!dateString) return t('home.time_recently', { defaultValue: 'Recently' })
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return t('home.time_recently', { defaultValue: 'Recently' })
  const diffMs = Date.now() - date.getTime()
  const diffMinutes = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffMinutes < 1) return t('home.time_just_now', { defaultValue: 'Just now' })
  if (diffHours < 1) return t('home.time_minutes_ago', { count: diffMinutes, defaultValue: `${diffMinutes} min ago` })
  if (diffHours < 24) return t('home.time_hours_ago', { count: diffHours, defaultValue: `${diffHours}h ago` })
  if (diffDays < 30) return t('home.time_days_ago', { count: diffDays, defaultValue: `${diffDays}d ago` })
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'short' })
}

function pickFeaturedIndex(pool) {
  if (!pool.length) return 0
  const withSalaryAndVerified = pool.findIndex(
    (job) => (job.salary_min || job.salary_max) && job.companies?.is_domain_verified
  )
  if (withSalaryAndVerified !== -1) return withSalaryAndVerified
  const withSalary = pool.findIndex((job) => job.salary_min || job.salary_max)
  return withSalary !== -1 ? withSalary : 0
}

function IconCheck() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}

function IconChevron() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 6 6 6-6 6" />
    </svg>
  )
}

export default function HomePage() {
  const { t, i18n } = useTranslation()
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [rawJobs, setRawJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [featuredIndex, setFeaturedIndex] = useState(0)
  const [jobCount, setJobCount] = useState(0)
  const locale = getLocaleTag(i18n)

  const loadData = useCallback(async () => {
    setLoading(true)
    setLoadError(false)

    const [jobsResult, countResult] = await Promise.all([
      supabase
        .from('jobs')
        .select('id, title, city, country, work_mode, is_remote, experience_level, job_type, salary_min, salary_max, created_at, company_id, companies ( id, name, is_domain_verified )')
        .eq('status', 'activ')
        .order('created_at', { ascending: false })
        .limit(14),
      supabase
        .from('jobs')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'activ'),
    ])

    if (jobsResult.error) {
      console.error('Supabase error loading homepage jobs:', jobsResult.error.message)
      setLoadError(true)
      setRawJobs([])
    } else if (jobsResult.data?.length) {
      const realJobs = jobsResult.data.filter((j) => !isTestJob(j))
      const pool = IS_PROD ? realJobs : realJobs.length > 0 ? realJobs : jobsResult.data
      setRawJobs(pool)
      setFeaturedIndex(pickFeaturedIndex(pool))
    } else {
      setRawJobs([])
    }

    if (!countResult.error) {
      setJobCount(countResult.count || 0)
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const formatCardItem = useCallback(
    (job) => {
      const company = job.companies?.name || t('home.verified_company', { defaultValue: 'Verified company' })
      return {
        raw: job,
        id: job.id,
        companyId: job.company_id || job.companies?.id || null,
        title: job.title,
        company,
        isVerified: Boolean(job.companies?.is_domain_verified),
        salary: formatJobSalary(job, locale, t),
        postedAt: formatRelativeTime(job.created_at, locale, t),
      }
    },
    [locale, t]
  )

  const featuredJob = useMemo(() => {
    const raw = rawJobs[featuredIndex]
    return raw ? formatCardItem(raw) : null
  }, [rawJobs, featuredIndex, formatCardItem])

  const latestJobs = useMemo(() => {
    const others = rawJobs.filter((_, index) => index !== featuredIndex)
    const source = others.length >= 3 ? others : rawJobs
    return source.slice(0, 5).map(formatCardItem)
  }, [rawJobs, featuredIndex, formatCardItem])

  const submitSearch = (event) => {
    event.preventDefault()
    const query = search.trim()
    navigate(query ? `/job-board?search=${encodeURIComponent(query)}` : '/job-board')
  }

  const candidateHref = user ? '/job-board' : '/auth?mode=register'
  const candidateCtaLabel = user
    ? t('home.candidate_cta_logged_in', { defaultValue: 'Explore jobs' })
    : t('home.candidate_cta')

  const isEmployer = profile?.role === 'angajator'
  const isCandidate = profile?.role === 'candidat'
  const employerHref = isEmployer
    ? '/dashboard'
    : isCandidate
      ? '/companies'
      : '/auth?mode=register&role=angajator'
  const employerCtaLabel = isEmployer
    ? t('home.employer_cta_logged_in', { defaultValue: 'Go to employer dashboard' })
    : isCandidate
      ? t('home.employer_cta_candidate', { defaultValue: 'Explore companies' })
      : t('home.employer_cta')

  const noSalaryLabel = t('dashboard.jobCard.salary_unspecified', { defaultValue: 'Salary not specified' })
  const verifiedLabel = t('home.verified_company', { defaultValue: 'Verified company' })

  return (
    <main className="home-page">
      <section className="home-hero">
        <div className="home-hero__inner home-hero__grid">
          <div className="home-hero__copy">
            <h1 className="home-hero__title">{t('home.title')}</h1>
            <p className="home-hero__description">{t('home.description')}</p>

            <form className="home-search" onSubmit={submitSearch} role="search">
              <label className="sr-only" htmlFor="home-job-search">{t('home.search_label')}</label>
              <input
                id="home-job-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('home.search_placeholder')}
              />
              <button type="submit">{t('home.search_button')}</button>
            </form>

            <div className="home-hero__chips" aria-label={t('home.quick_searches_aria', { defaultValue: 'Quick searches' })}>
              {QUICK_CHIPS.map((chip) => (
                <Link key={chip.to} to={chip.to} className="home-chip">
                  {chip.label || t(chip.labelKey, { defaultValue: chip.fallback })}
                </Link>
              ))}
            </div>
          </div>

          <aside className="home-hero__aside" aria-label={t('home.featured_job_aria', { defaultValue: 'Featured job' })}>
            {loading ? (
              <div className="home-preview-card home-preview-card--loading" aria-busy="true">
                <div className="home-preview-card__head">
                  <span className="home-skel home-skel--avatar" />
                  <div className="home-preview-card__head-text">
                    <span className="home-skel home-skel--title" />
                    <span className="home-skel home-skel--company" />
                  </div>
                </div>
                <span className="home-skel home-skel--meta" />
                <div className="home-preview-card__footer">
                  <span className="home-skel home-skel--company" />
                </div>
              </div>
            ) : loadError ? (
              <div className="home-preview-card home-preview-card--empty" role="alert">
                <strong className="home-preview-card__title">
                  {t('home.load_error_title', { defaultValue: 'Could not load featured jobs' })}
                </strong>
                <p className="home-preview-card__meta">
                  {t('home.load_error_copy', { defaultValue: 'Please check your connection and try again.' })}
                </p>
                <div className="home-preview-card__footer">
                  <button type="button" onClick={loadData} className="home-preview-card__retry">
                    {t('home.retry', { defaultValue: 'Retry' })}
                  </button>
                  <Link to="/job-board" className="home-preview-card__apply">
                    {t('home.browse_jobs')} <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </div>
            ) : featuredJob ? (
              <div className="home-preview-card">
                <div className="home-preview-card__head">
                  <CompanyAvatar name={featuredJob.company} size="md" />
                  <div className="home-preview-card__head-text">
                    <Link to={`/job-board/${featuredJob.id}`} className="home-preview-card__title-link">
                      <strong className="home-preview-card__title">{featuredJob.title}</strong>
                    </Link>
                    <div className="home-preview-card__company-line">
                      {featuredJob.companyId ? (
                        <Link to={`/companies/${featuredJob.companyId}`} className="home-preview-card__company-link">
                          {featuredJob.company}
                        </Link>
                      ) : (
                        <span className="home-preview-card__company-name">{featuredJob.company}</span>
                      )}
                      {featuredJob.isVerified && (
                        <span className="home-latest__verified" title={verifiedLabel} aria-label={verifiedLabel}>
                          <IconCheck />
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <JobMetaChips job={featuredJob.raw} compact className="home-preview-card__chips" />

                <div className="home-preview-card__footer">
                  <div className="home-preview-card__salary-wrap">
                    <span className={`home-preview-card__salary ${featuredJob.salary ? '' : 'home-preview-card__salary--muted'}`}>
                      {featuredJob.salary || noSalaryLabel}
                    </span>
                    <span className="home-preview-card__posted">{featuredJob.postedAt}</span>
                  </div>
                  <Link to={`/job-board/${featuredJob.id}`} className="home-preview-card__apply">
                    {t('home.apply_to_job')} <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="home-preview-card home-preview-card--empty">
                <strong className="home-preview-card__title">
                  {t('home.empty_featured_title', { defaultValue: 'Explore opportunities on zJob' })}
                </strong>
                <p className="home-preview-card__meta">
                  {t('home.empty_featured_copy', { defaultValue: 'Browse active roles or create your employer account to post a job.' })}
                </p>
                <div className="home-preview-card__footer">
                  <Link to="/job-board" className="home-preview-card__apply">
                    {t('home.browse_jobs')} <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </div>
            )}
          </aside>
        </div>
      </section>

      {(loading || latestJobs.length > 0) && (
        <section className="home-latest" aria-labelledby="home-latest-heading">
          <div className="home-latest__header">
            <h2 id="home-latest-heading" className="home-latest__heading">
              {t('home.latest_title', { defaultValue: 'Latest open positions' })}
            </h2>
            <Link to="/job-board" className="home-latest__browse">
              {t('home.browse_jobs')}{jobCount > 0 ? ` (${jobCount})` : ''} <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="home-latest__list" aria-busy={loading}>
            {loading && Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="home-latest__row" aria-hidden="true">
                <div className="home-latest__row-main">
                  <span className="home-skel home-skel--avatar" />
                  <div className="home-latest__info">
                    <span className="home-skel home-skel--title" />
                    <span className="home-skel home-skel--company" />
                    <span className="home-skel home-skel--meta" />
                  </div>
                </div>
              </div>
            ))}
            {!loading && latestJobs.map((item) => (
              <article key={item.id} className="home-latest__row home-latest__row--clickable">
                <div className="home-latest__row-main">
                  <CompanyAvatar name={item.company} size="md" />
                  <div className="home-latest__info">
                    <h3 className="home-latest__title">
                      <Link to={`/job-board/${item.id}`} className="home-latest__title-link">
                        {item.title}
                      </Link>
                    </h3>
                    <div className="home-latest__company-line">
                      {item.companyId ? (
                        <Link to={`/companies/${item.companyId}`} className="home-latest__company">
                          {item.company}
                        </Link>
                      ) : (
                        <span className="home-latest__company">{item.company}</span>
                      )}
                      {item.isVerified && (
                        <span className="home-latest__verified" title={verifiedLabel} aria-label={verifiedLabel}>
                          <IconCheck />
                        </span>
                      )}
                      <span className="home-latest__posted">· {item.postedAt}</span>
                    </div>
                    <JobMetaChips job={item.raw} compact className="home-latest__chips" />
                  </div>
                </div>
                <div className="home-latest__row-right">
                  <span className={`home-latest__salary ${item.salary ? 'home-latest__salary--disclosed' : ''}`}>
                    {item.salary || noSalaryLabel}
                  </span>
                  <span className="home-latest__chevron" aria-hidden="true"><IconChevron /></span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="home-audience">
        <div className="home-audience__card home-audience__card--candidate">
          <h2>{t('home.candidate_title')}</h2>
          <p>{t('home.candidate_copy')}</p>
          <Link className="home-audience__link" to={candidateHref}>
            {candidateCtaLabel} <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="home-audience__card home-audience__card--employer">
          <h2>{t(isCandidate ? 'home.employer_candidate_title' : 'home.employer_title')}</h2>
          <p>{t(isCandidate ? 'home.employer_candidate_copy' : 'home.employer_copy')}</p>
          <Link className="home-audience__link home-audience__link--light" to={employerHref}>
            {employerCtaLabel} <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <footer className="home-footer">
        <div className="home-footer__content">
          <div className="home-footer__brand">
            <span className="home-footer__logo">zJob</span>
            <p className="home-footer__tagline">{t('legal.footer_tagline')}</p>
            <div className="home-footer__legal">
              <p className="home-footer__legal-line">{t('legal.footer_cui')}</p>
              <p className="home-footer__legal-line">{t('legal.footer_address')}</p>
              <p className="home-footer__legal-line">{t('legal.footer_email')}</p>
            </div>
          </div>
          <div className="home-footer__links">
            <Link to="/confidentialitate">{t('legal.footer_privacy')}</Link>
            <Link to="/cookie-uri">{t('legal.footer_cookies')}</Link>
            <Link to="/termeni">{t('legal.footer_terms')}</Link>
            <button type="button" onClick={() => { localStorage.removeItem('zjob_cookie_consent'); window.location.reload() }} className="home-footer__cookie-settings">{t('legal.cookie_settings')}</button>
          </div>
        </div>
        <div className="home-footer__bottom">
          <span>&copy; {new Date().getFullYear()} zJob. {t('legal.footer_rights')}</span>
          <span>
            <a href="https://anpc.ro/" target="_blank" rel="noopener noreferrer" className="home-footer__bottom-link">{t('legal.footer_anpc')}</a>
            {' · '}
            <a href="https://ec.europa.eu/consumers/odr" target="_blank" rel="noopener noreferrer" className="home-footer__bottom-link">SOL/ODR</a>
          </span>
        </div>
      </footer>
    </main>
  )
}
