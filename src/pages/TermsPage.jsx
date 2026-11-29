import { useTranslation } from 'react-i18next'

export default function TermsPage() {
  const { t } = useTranslation()

  return (
    <main className="legal-page">
      <header className="legal-header">
        <h1>{t('legal.title_terms')}</h1>
        <p className="legal-intro">{t('legal.terms_accept')}</p>
      </header>

      <article className="legal-section">
        <h2>{t('legal.terms_eligibility')}</h2>
        <p>{t('legal.terms_eligibility_copy')}</p>
      </article>

      <article className="legal-section">
        <h2>{t('legal.terms_employer')}</h2>
        <p>{t('legal.terms_employer_copy')}</p>
      </article>

      <article className="legal-section">
        <h2>{t('legal.terms_candidate')}</h2>
        <p>{t('legal.terms_candidate_copy')}</p>
      </article>

      <article className="legal-section">
        <h2>{t('legal.terms_liability')}</h2>
        <p>{t('legal.terms_liability_copy')}</p>
      </article>

      <footer className="legal-footer">
        <p className="legal-disclaimer">
          {t('legal.contact_footer', { defaultValue: 'Întrebări sau solicitări privind termenii de utilizare: contact@zjob.ro' })}
        </p>
      </footer>
    </main>
  )
}
