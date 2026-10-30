import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/AuthProvider'

export default function HomePage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')

  const submitSearch = (event) => {
    event.preventDefault()
    const query = search.trim()
    navigate(query ? `/jobs?search=${encodeURIComponent(query)}` : '/jobs')
  }

  const accountHref = user ? '/jobs' : '/auth?mode=register'

  return (
    <main className="home-page">
      <section className="home-hero">
        <div className="home-hero__copy">
          <span className="home-eyebrow">{t('home.eyebrow')}</span>
          <h1>{t('home.title')}</h1>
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
            <Link to="/jobs">{t('home.browse_jobs')} <span aria-hidden="true">→</span></Link>
            <span>{t('home.no_account_needed')}</span>
          </div>
        </div>
        <div className="home-hero__visual" aria-hidden="true">
          <div className="home-visual-card home-visual-card--back"><span>✓</span><i /><i /><i /></div>
          <div className="home-visual-card home-visual-card--front">
            <span className="home-visual-card__badge">{t('home.visual_badge')}</span>
            <strong>{t('home.visual_title')}</strong>
            <span className="home-visual-card__meta">{t('home.visual_meta')}</span>
            <div className="home-visual-card__tags"><i /><i /><i /></div>
            <div className="home-visual-card__footer"><span /><span /></div>
          </div>
          <div className="home-visual-orbit home-visual-orbit--one" />
          <div className="home-visual-orbit home-visual-orbit--two" />
        </div>
      </section>

      <section className="home-benefits" aria-label={t('home.benefits_title')}>
        <div className="home-benefits__intro">
          <span className="home-eyebrow">{t('home.benefits_eyebrow')}</span>
          <h2>{t('home.benefits_title')}</h2>
        </div>
        <article className="home-benefit">
          <span className="home-benefit__number">01</span>
          <h3>{t('home.benefit_one_title')}</h3>
          <p>{t('home.benefit_one_copy')}</p>
        </article>
        <article className="home-benefit">
          <span className="home-benefit__number">02</span>
          <h3>{t('home.benefit_two_title')}</h3>
          <p>{t('home.benefit_two_copy')}</p>
        </article>
        <article className="home-benefit">
          <span className="home-benefit__number">03</span>
          <h3>{t('home.benefit_three_title')}</h3>
          <p>{t('home.benefit_three_copy')}</p>
        </article>
      </section>

      <section className="home-audience">
        <div>
          <span className="home-eyebrow">{t('home.candidate_eyebrow')}</span>
          <h2>{t('home.candidate_title')}</h2>
          <p>{t('home.candidate_copy')}</p>
          <Link className="home-audience__link" to={accountHref}>{t('home.candidate_cta')} <span aria-hidden="true">→</span></Link>
        </div>
        <div>
          <span className="home-eyebrow">{t('home.employer_eyebrow')}</span>
          <h2>{t('home.employer_title')}</h2>
          <p>{t('home.employer_copy')}</p>
          <Link className="home-audience__link" to={user ? '/dashboard' : '/auth?mode=register&role=angajator'}>{t('home.employer_cta')} <span aria-hidden="true">→</span></Link>
        </div>
      </section>
    </main>
  )
}
