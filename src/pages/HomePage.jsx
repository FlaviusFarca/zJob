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
        <div className="home-hero__inner">
          <div className="home-hero__copy">
            <span className="home-eyebrow">{t('home.eyebrow')}</span>
            <div className="home-hero__title-row">
              <h1 style={{ flex: 1, minWidth: 0, maxWidth: '65ch', overflowWrap: 'anywhere' }}>{t('home.title')}</h1>
              <div className="home-preview-card home-preview-card--inline" style={{ flexShrink: 0 }}>
                <div className="home-preview-card__header">
                  <span className="home-preview-card__badge">{t('home.visual_badge')}</span>
                  <span className="home-preview-card__time">Acum 2 ore</span>
                </div>
                <strong className="home-preview-card__title">Frontend Developer (React)</strong>
                <p className="home-preview-card__company">TechVision Studio SRL • București (Hibrid)</p>
                <div className="home-preview-card__tags">
                  <span className="home-tag">React</span>
                  <span className="home-tag">TypeScript</span>
                  <span className="home-tag">Tailwind</span>
                </div>
                <div className="home-preview-card__footer">
                  <span className="home-preview-card__salary">7.000 - 10.000 RON</span>
                  <Link to="/jobs" className="home-preview-card__apply">{t('home.apply_to_job')} <span aria-hidden="true">→</span></Link>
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
              <Link to="/jobs">{t('home.browse_jobs')} <span aria-hidden="true">→</span></Link>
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
          <span>&copy; {new Date().getFullYear()} zJob. Toate drepturile rezervate.</span>
          <span>{t('legal.footer_anpc')}</span>
        </div>
      </footer>
    </main>
  )
}
