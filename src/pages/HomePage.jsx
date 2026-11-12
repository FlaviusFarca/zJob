import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'

const FALLBACK_JOB = {
  id: null,
  title: 'Frontend Developer (React)',
  company: 'TechVision Studio SRL',
  location: 'București (Hibrid)',
  tags: ['React', 'TypeScript', 'Tailwind'],
  salary: '7.000 - 10.000 RON',
  postedAt: { ro: 'Recent', en: 'Recently' },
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

export default function HomePage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [rawFeaturedJob, setRawFeaturedJob] = useState(null)
  const language = i18n.resolvedLanguage?.startsWith('en') ? 'en' : 'ro'

  useEffect(() => {
    let isMounted = true

    async function loadFeaturedJob() {
      const { data: jobs, error } = await supabase
        .from('jobs')
        .select('*')
        .eq('status', 'activ')
        .order('created_at', { ascending: false })
        .limit(15)

      if (error) {
        console.error('Eroare Supabase la preluarea jobului:', error.message)
        return
      }

      if (jobs?.length && isMounted) {
        setRawFeaturedJob(jobs[Math.floor(Math.random() * jobs.length)])
      }
    }

    loadFeaturedJob()
    return () => {
      isMounted = false
    }
  }, [])

  const featuredJob = useMemo(() => {
    if (!rawFeaturedJob) {
      return {
        ...FALLBACK_JOB,
        postedAt: FALLBACK_JOB.postedAt[language] || FALLBACK_JOB.postedAt.ro,
      }
    }

    const job = rawFeaturedJob
    return {
      id: job.id,
      title: job.title,
      company: job.company_name || job.company || (language === 'en' ? 'Verified company' : 'Companie verificată'),
      location: [job.location || job.city, job.work_mode || job.remote_type]
        .filter(Boolean)
        .join(' • '),
      tags: Array.isArray(job.tags)
        ? job.tags.slice(0, 3)
        : Array.isArray(job.skills)
          ? job.skills.slice(0, 3)
          : [],
      salary:
        job.salary_min && job.salary_max
          ? `${Number(job.salary_min).toLocaleString(language === 'en' ? 'en-GB' : 'ro-RO')} - ${Number(job.salary_max).toLocaleString(language === 'en' ? 'en-GB' : 'ro-RO')} ${job.currency || 'RON'}`
          : job.salary || (language === 'en' ? 'Salary confidential' : 'Salariu confidențial'),
      postedAt: formatRelativeTime(job.created_at, language),
    }
  }, [rawFeaturedJob, language])

  const submitSearch = (event) => {
    event.preventDefault()
    const query = search.trim()
    navigate(query ? `/job-board?search=${encodeURIComponent(query)}` : '/job-board')
  }

  const accountHref = user ? '/job-board' : '/auth?mode=register'
  const jobDetailsHref = featuredJob?.id ? `/job-board/${featuredJob.id}` : '/job-board'

  return (
    <main className="home-page">
      <section className="home-hero">
        <div className="home-hero__inner">
          <div className="home-hero__copy">
            <span className="home-eyebrow">{t('home.eyebrow')}</span>
            <div className="home-hero__title-row">
              <h1 className="home-hero__title">{t('home.title')}</h1>

              <div className="home-preview-card home-preview-card--inline">
                <div className="home-preview-card__header">
                  <span className="home-preview-card__badge">{t('home.visual_badge')}</span>
                  <span className="home-preview-card__time">{featuredJob.postedAt}</span>
                </div>
                <Link to={jobDetailsHref} className="home-preview-card__title-link">
                  <strong className="home-preview-card__title">{featuredJob.title}</strong>
                </Link>
                <p className="home-preview-card__company">
                  {featuredJob.company}{featuredJob.location ? ` • ${featuredJob.location}` : ''}
                </p>

                {featuredJob.tags.length > 0 && (
                  <div className="home-preview-card__tags">
                    {featuredJob.tags.map((tag) => (
                      <span key={tag} className="home-tag">{tag}</span>
                    ))}
                  </div>
                )}

                <div className="home-preview-card__footer">
                  <span className="home-preview-card__salary">{featuredJob.salary}</span>
                  <Link to={jobDetailsHref} className="home-preview-card__apply">
                    {t('home.apply_to_job')} <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </div>
            </div>

            <p>{t('home.description')}</p>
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
            <div className="home-hero__links">
              <Link to="/job-board">{t('home.browse_jobs')} <span aria-hidden="true">→</span></Link>
              <span>{t('home.no_account_needed')}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="home-value-props" aria-label={t('home.value_one_title')}>
        <div className="home-value-prop">
          <span className="home-value-prop__number">1</span>
          <h3>{t('home.value_one_title')}</h3>
          <p>{t('home.value_one_copy')}</p>
        </div>
        <div className="home-value-prop">
          <span className="home-value-prop__number">2</span>
          <h3>{t('home.value_two_title')}</h3>
          <p>{t('home.value_two_copy')}</p>
        </div>
        <div className="home-value-prop">
          <span className="home-value-prop__number">3</span>
          <h3>{t('home.value_three_title')}</h3>
          <p>{t('home.value_three_copy')}</p>
        </div>
      </section>

      <section className="home-audience">
        <div className="home-audience__card">
          <span className="home-eyebrow">{t('home.candidate_eyebrow')}</span>
          <h2>{t('home.candidate_title')}</h2>
          <p>{t('home.candidate_copy')}</p>
          <Link className="home-audience__link" to={accountHref}>{t('home.candidate_cta')} <span aria-hidden="true">→</span></Link>
        </div>
        <div className="home-audience__card">
          <span className="home-eyebrow">{t('home.employer_eyebrow')}</span>
          <h2>{t('home.employer_title')}</h2>
          <p>{t('home.employer_copy')}</p>
          <Link className="home-audience__link" to={user ? '/dashboard' : '/auth?mode=register&role=angajator'}>{t('home.employer_cta')} <span aria-hidden="true">→</span></Link>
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