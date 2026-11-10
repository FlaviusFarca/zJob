import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

export default function Footer() {
  const { t } = useTranslation()
  const [newsletter, setNewsletter] = useState('')
  const [newsletterConsent, setNewsletterConsent] = useState(false)
  const [newsletterStatus, setNewsletterStatus] = useState(null)

  const handleNewsletter = (e) => {
    e.preventDefault()
    if (!newsletterConsent) {
      setNewsletterStatus('consent_required')
      return
    }
    setNewsletterStatus('subscribed')
  }

  return (
    <footer className="site-footer">
      <div className="footer__container">
        <div className="footer__brand">
          <div className="footer__logo">zJob</div>
          <p className="footer__tagline">{t('footer_tagline')}</p>
        </div>

        <nav className="footer__legal">
          <h4 className="footer__heading">{t('footer_legal_links')}</h4>
          <ul className="footer__link-list">
            <li><Link to="/confidentialitate">{t('footer_privacy')}</Link></li>
            <li><Link to="/cookie-uri">{t('footer_cookies')}</Link></li>
            <li><Link to="/termeni">{t('footer_terms')}</Link></li>
            <li><button className="footer__link--settings">{t('footer_cookie_settings')}</button></li>
          </ul>
        </nav>

        <div className="footer__company">
          <h4 className="footer__heading">{t('footer_company_info')}</h4>
          <p className="footer__company-name">{t('footer_company')}</p>
          <p className="footer__cui">{t('footer_cui')}</p>
          <p className="footer__address">{t('footer_address')}</p>
          <p className="footer__email">{t('footer_email')}</p>
          <p className="footer__phone">{t('footer_phone')}</p>
        </div>

        <div className="footer__newsletter">
          <h4 className="footer__heading">{t('footer_newsletter')}</h4>
          <p className="footer__newsletter-desc">{t('footer_newsletter_desc')}</p>
          <form onSubmit={handleNewsletter} className="footer__newsletter-form">
            <input
              type="email"
              placeholder={t('footer_email_placeholder')}
              value={newsletter}
              onChange={(e) => setNewsletter(e.target.value)}
              required
            />
            <label className="footer__consent-label">
              <input
                type="checkbox"
                checked={newsletterConsent}
                onChange={(e) => setNewsletterConsent(e.target.checked)}
              />
              {t('footer_newsletter_consent')}
            </label>
            <button type="submit" className="footer__newsletter-btn">
              {t('footer_subscribe')}
            </button>
          </form>
          {newsletterStatus === 'consent_required' && (
            <p className="footer__newsletter-error">{t('footer_newsletter_consent_required')}</p>
          )}
          {newsletterStatus === 'subscribed' && (
            <p className="footer__newsletter-success">{t('footer_newsletter_success')}</p>
          )}
        </div>

        <div className="footer__authority">
          <p className="footer__anpc">{t('footer_anpc')}</p>
        </div>

        <div className="footer__bottom">
          <p className="footer__disclaimer">{t('footer_disclaimer')}</p>
        </div>
      </div>
    </footer>
  )
}
