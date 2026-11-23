import './home.css'
import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'

const FALLBACK_JOB = {
  id: null,
  companyId: null,
  title: 'Frontend Developer (React)',
  company: 'TechVision Studio SRL',
  isVerified: true,
  location: 'București',
  modeLabel: 'Hybrid',
  jobType: 'Full-time',
  tags: ['React', 'TypeScript', 'Tailwind'],
  salary: '7.000 - 10.000 RON',
  postedAt: { ro: 'Recent', en: 'Recently' },
}

const QUICK_CHIPS = [
  { labelKey: 'jobBoard.remote', fallback: 'Remote', to: '/job-board?work_mode=remote' },
  { labelKey: 'jobBoard.hybrid', fallback: 'Hybrid', to: '/job-board?work_mode=hybrid' },
  { labelKey: 'jobBoard.entry', fallback: 'Entry-level', to: '/job-board?experience_level=entry' },
  { label: 'Frontend', to: '/job-board?search=Frontend' },
  { label: 'Cluj-Napoca', to: '/job-board?search=Cluj-Napoca' },
]

// În producție ascundem strict joburile de test; în dev le păstrăm ca fallback.
const IS_PROD = import.meta.env.PROD
const isTestJob = (job) => /\[test|\(test data\)/i.test(`${job.title || ''} ${job.companies?.name || ''}`)

// 0..4 – culoare stabilă pentru logo-ul companiei, în funcție de nume
function companyTone(name = '') {
  let hash = 0
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  return hash % 5
}

function formatRelativeTime(dateString, language = 'ro') {
  if (!dateString) return language === 'en' ? 'Recently' : 'Recent'
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return language === 'en' ? 'Recently' : 'Recent'
  const diffMs = Date.now() - date.getTime()
  const diffMinutes = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)
  const locale = language === 'en' ? 'en-GB' : 'ro-RO'

  if (diffMinutes < 1) return language === 'en' ? 'Just now' : 'Acum câteva minute'
  if (diffHours < 1) return language === 'en' ? `${diffMinutes} min ago` : `Acum ${diffMinutes} min`
  if (diffHours < 24) {
    if (language === 'en') return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`
    return `Acum ${diffHours} ${diffHours === 1 ? 'oră' : 'ore'}`
  }
  if (diffDays < 30) {
    if (language === 'en') return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`
    return `Acum ${diffDays} ${diffDays === 1 ? 'zi' : 'zile'}`
  }
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'short' })
}

function formatJobCardData(job, language, t) {
  const locale = language === 'en' ? 'en-GB' : 'ro-RO'
  const modeLabel =
    job.work_mode === 'hybrid'
      ? t('jobBoard.hybrid', { defaultValue: 'Hybrid' })
      : job.work_mode === 'remote' || job.is_remote
        ? t('jobBoard.remote', { defaultValue: 'Remote' })
        : t('jobBoard.on_site', { defaultValue: 'On-site' })

  const cityPart = [job.city, job.country].filter(Boolean).join(', ')
  const location = cityPart || (job.work_mode === 'remote' || job.is_remote ? (language === 'en' ? 'Anywhere' : 'Oriunde') : '')

  const salary =
    job.salary_min && job.salary_max
      ? `${Number(job.salary_min).toLocaleString(locale)} - ${Number(job.salary_max).toLocaleString(locale)} RON`
      : job.salary_min
        ? `${t('jobBoard.from', { defaultValue: 'From' })} ${Number(job.salary_min).toLocaleString(locale)} RON`
        : job.salary_max
          ? `${t('jobBoard.up_to', { defaultValue: 'Up to' })} ${Number(job.salary_max).toLocaleString(locale)} RON`
          : null

  const company = job.companies?.name || job.company_name || (language === 'en' ? 'Verified company' : 'Companie verificată')

  return {
    id: job.id,
    companyId: job.company_id || job.companies?.id || null,
    title: job.title,
    company,
    companyInitial: (company || 'C').trim().charAt(0).toUpperCase(),
    companyTone: companyTone(company),
    isVerified: Boolean(job.companies?.is_domain_verified),
    location,
    modeLabel,
    jobType: job.job_type ? job.job_type.charAt(0).toUpperCase() + job.job_type.slice(1) : '',
    tags: Array.isArray(job.tags) ? job.tags.slice(0, 3) : Array.isArray(job.skills) ? job.skills.slice(0, 3) : [],
    salary,
    postedAt: formatRelativeTime(job.created_at, language),
  }
}

function IconCheck() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
  const { user } = useAuth()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [rawJobs, setRawJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [featuredIndex, setFeaturedIndex] = useState(0)
  const [jobCount, setJobCount] = useState(0)
  const language = i18n.resolvedLanguage?.startsWith('en') ? 'en' : 'ro'

  useEffect(() => {
    let isMounted = true

    async function loadJobs() {
      const { data: jobs, error } = await supabase
        .from('jobs')
        .select('id, title, city, country, work_mode, is_remote, job_type, salary_min, salary_max, created_at, company_id, companies ( id, name, is_domain_verified )')
        .eq('status', 'activ')
        .order('created_at', { ascending: false })
        .limit(14)

      if (error) {
        console.error('Eroare Supabase la preluarea joburilor:', error.message)
        if (isMounted) setLoading(false)
        return
      }

      if (jobs?.length && isMounted) {
        const realJobs = jobs.filter((j) => !isTestJob(j))
        // producție: doar joburi reale; dev: dacă nu există, arătăm și testele
        const pool = IS_PROD ? realJobs : realJobs.length > 0 ? realJobs : jobs
        setRawJobs(pool)
        setFeaturedIndex(Math.floor(Math.random() * Math.min(pool.length, 5)))
      }
      if (isMounted) setLoading(false)
    }

    async function loadJobCount() {
      const { count } = await supabase.from('jobs').select('id', { count: 'exact', head: true }).eq('status', 'activ')
      if (isMounted) setJobCount(count || 0)
    }

    loadJobs()
    loadJobCount()
    return () => { isMounted = false }
  }, [])

  const featuredJob = useMemo(() => {
    const raw = rawJobs[featuredIndex]
    if (!raw) {
      return {
        ...FALLBACK_JOB,
        postedAt: FALLBACK_JOB.postedAt[language] || FALLBACK_JOB.postedAt.ro,
      }
    }
    return formatJobCardData(raw, language, t)
  }, [rawJobs, featuredIndex, language, t])

  // Lista exclude jobul din hero (ca să nu apară de două ori), dacă mai sunt suficiente
  const latestJobs = useMemo(() => {
    const others = rawJobs.filter((_, index) => index !== featuredIndex)
    const source = others.length >= 3 ? others : rawJobs
    return source.slice(0, 5).map((job) => formatJobCardData(job, language, t))
  }, [rawJobs, featuredIndex, language, t])

  const submitSearch = (event) => {
    event.preventDefault()
    const query = search.trim()
    navigate(query ? `/job-board?search=${encodeURIComponent(query)}` : '/job-board')
  }

  const accountHref = user ? '/job-board' : '/auth?mode=register'
  const jobDetailsHref = featuredJob?.id ? `/job-board/${featuredJob.id}` : '/job-board'
  const noSalaryLabel = language === 'en' ? 'Salary not disclosed' : 'Salariu nedeclarat'
  const verifiedLabel = language === 'en' ? 'Verified company' : 'Companie verificată'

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

            <div className="home-hero__chips" aria-label={language === 'en' ? 'Quick searches' : 'Căutări rapide'}>
              {QUICK_CHIPS.map((chip) => (
                <Link key={chip.to} to={chip.to} className="home-chip">
                  {chip.label || t(chip.labelKey, { defaultValue: chip.fallback })}
                </Link>
              ))}
            </div>

          </div>

          <aside className="home-hero__aside" aria-label={language === 'en' ? 'Featured job' : 'Job recomandat'}>
            <div className={`home-preview-card${loading ? ' home-preview-card--loading' : ''}`}>
              {featuredJob.id ? (
                <Link to={jobDetailsHref} className="home-preview-card__title-link">
                  <strong className="home-preview-card__title">{featuredJob.title}</strong>
                </Link>
              ) : (
                <strong className="home-preview-card__title">{featuredJob.title}</strong>
              )}
              <p className="home-preview-card__company">
                {featuredJob.companyId ? (
                  <Link to={`/companies/${featuredJob.companyId}`} className="home-preview-card__company-link">
                    {featuredJob.company}
                  </Link>
                ) : (
                  featuredJob.company
                )}
              </p>
              <p className="home-preview-card__meta">
                {[featuredJob.location, featuredJob.modeLabel, featuredJob.jobType, featuredJob.postedAt].filter(Boolean).join(' · ')}
              </p>

              {featuredJob.tags.length > 0 && (
                <div className="home-preview-card__tags">
                  {featuredJob.tags.map((tag) => (
                    <span key={tag} className="home-tag">{tag}</span>
                  ))}
                </div>
              )}

              <div className="home-preview-card__footer">
                <span className={`home-preview-card__salary ${featuredJob.salary ? '' : 'home-preview-card__salary--muted'}`}>
                  {featuredJob.salary || noSalaryLabel}
                </span>
                <Link to={jobDetailsHref} className="home-preview-card__apply">
                  {t('home.apply_to_job')} <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {(loading || latestJobs.length > 0) && (
        <section className="home-latest" aria-labelledby="home-latest-heading">
          <div className="home-latest__header">
            <div>
              <h2 id="home-latest-heading" className="home-latest__heading">
                {t('home.latest_title', { defaultValue: 'Latest open positions' })}
              </h2>
            </div>
            <Link to="/job-board" className="home-latest__browse">
              {t('home.browse_jobs')}{jobCount > 0 ? ` (${jobCount})` : ''} <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="home-latest__list" aria-busy={loading}>
            {loading && Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="home-latest__row" aria-hidden="true">
                <div className="home-latest__row-main">
                  <span className="home-latest__logo home-latest__logo--skeleton" />
                  <div className="home-latest__info">
                    <span className="home-skel home-skel--title" />
                    <span className="home-skel home-skel--company" />
                    <span className="home-skel home-skel--meta" />
                  </div>
                </div>
              </div>
            ))}
            {!loading && latestJobs.map((item) => (
              <article key={item.id || `${item.title}-${item.company}`} className="home-latest__row">
                <div className="home-latest__row-main">
                  <span className={`home-latest__logo home-latest__logo--${item.companyTone}`} aria-hidden="true">
                    {item.companyInitial}
                  </span>
                  <div className="home-latest__info">
                    <h3 className="home-latest__title">
                      {item.id ? (
                        <Link to={`/job-board/${item.id}`} className="home-latest__title-link">{item.title}</Link>
                      ) : (
                        item.title
                      )}
                    </h3>
                    <div className="home-latest__company-line">
                      {item.companyId ? (
                        <Link to={`/companies/${item.companyId}`} className="home-latest__company">{item.company}</Link>
                      ) : (
                        <span className="home-latest__company">{item.company}</span>
                      )}
                      {item.isVerified && (
                        <span className="home-latest__verified" title={verifiedLabel} aria-label={verifiedLabel}>
                          <IconCheck />
                        </span>
                      )}
                    </div>
                    <div className="home-latest__meta">
                      {[item.location, item.modeLabel, item.jobType, item.postedAt].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                </div>
                <div className="home-latest__row-right">
                  <span className={`home-latest__salary ${item.salary ? 'home-latest__salary--disclosed' : ''}`}>
                    {item.salary || noSalaryLabel}
                  </span>
                  <span className="home-latest__chevron"><IconChevron /></span>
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
          <Link className="home-audience__link" to={accountHref}>{t('home.candidate_cta')} <span aria-hidden="true">→</span></Link>
        </div>
        <div className="home-audience__card home-audience__card--employer">
          <h2>{t('home.employer_title')}</h2>
          <p>{t('home.employer_copy')}</p>
          <Link className="home-audience__link home-audience__link--light" to={user ? '/dashboard' : '/auth?mode=register&role=angajator'}>{t('home.employer_cta')} <span aria-hidden="true">→</span></Link>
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