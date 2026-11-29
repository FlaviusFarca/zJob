import { useTranslation } from 'react-i18next'

export default function PrivacyPolicyPage() {
  const { t } = useTranslation()

  return (
    <main className="legal-page">
      <header className="legal-header">
        <h1>{t('legal.title_privacy')}</h1>
        <p className="legal-intro">{t('legal.data_collected_copy')}</p>
      </header>

      <article className="legal-section">
        <h2>{t('legal.operator')}</h2>
        <p>{t('legal.operator_copy')}</p>
      </article>

      <article className="legal-section">
        <h2>{t('legal.data_collected')}</h2>
        <p>{t('legal.data_collected_copy')}</p>
      </article>

      <article className="legal-section">
        <h2>{t('legal.purpose')}</h2>
        <p>{t('legal.purpose_copy')}</p>
      </article>

      <article className="legal-section">
        <h2>{t('legal.retention')}</h2>
        <p>{t('legal.retention_copy')}</p>
      </article>

      <article className="legal-section">
        <h2>{t('legal.recipients')}</h2>
        <p>{t('legal.recipients_copy')}</p>
      </article>

      <article className="legal-section">
        <h2>{t('legal.rights')}</h2>
        <p>{t('legal.rights_copy')}</p>
      </article>

      <article className="legal-section">
        <h2>{t('legal.dpo')}</h2>
        <p>{t('legal.dpo_copy')}</p>
      </article>

      <footer className="legal-footer">
        <p className="legal-disclaimer">
          {t('legal.contact_footer', { defaultValue: 'Întrebări sau solicitări privind datele personale: contact@zjob.ro' })}
        </p>
      </footer>
    </main>
  )
}
