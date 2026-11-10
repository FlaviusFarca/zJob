import { useTranslation } from 'react-i18next'

export default function Footer() {
  const { t } = useTranslation()

  return (
    <footer className="site-footer">
      <div className="footer__container">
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
