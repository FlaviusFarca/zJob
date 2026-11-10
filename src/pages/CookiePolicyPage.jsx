import { useTranslation } from 'react-i18next'

export default function CookiePolicyPage() {
  const { t } = useTranslation()

  return (
    <main className="legal-page">
      <header className="legal-header">
        <span className="legal-eyebrow">{t('legal.title_cookies')}</span>
        <h1>{t('legal.title_cookies')}</h1>
        <p className="legal-intro">{t('legal.cookies_copy')}</p>
      </header>

      <article className="legal-section">
        <h2>{t('legal.necessary')}</h2>
        <p>{t('legal.necessary_copy')}</p>
      </article>

      <article className="legal-section">
        <h2>{t('legal.analytics')}</h2>
        <p>{t('legal.analytics_copy')}</p>
      </article>

      <article className="legal-section">
        <h2>{t('legal.marketing')}</h2>
        <p>{t('legal.marketing_copy')}</p>
      </article>

      <article className="legal-section">
        <h2>Cum poți gestiona cookie-urile</h2>
        <p>Poți accepta sau refuza cookie-urile opționale prin bannerul de consent afișat la prima vizitare. Poți schimba alegerea oricând prin linkul „Setări cookie-uri" din subsolul fiecărei pagini sau prin setările browserului tău.</p>
      </article>

      <article className="legal-section">
        <h2>Durata de viață a cookie-urilor</h2>
        <p>Cookie-urile de sesiune sunt șterse atunci când închizi browserul. Cookie-urile persistente rămâneră pe dispozitivul tău pentru perioada specificată în parametrile lor sau până le ștergi manual.</p>
      </article>

      <footer className="legal-footer">
        <p className="legal-disclaimer">
          Acesta este un document generic pentru demonstrație. Înainte de lansare, identifică cookie-urile reale folosite pe site și actualizează această listă cu numele furnizorilor, scopurile și duratele exacte.
        </p>
      </footer>
    </main>
  )
}
