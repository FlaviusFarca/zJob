import { getCompanyInitials } from '../lib/companyInitials'
import './shared-ui.css'

export default function CompanyAvatar({
  name,
  logoUrl,
  size = 'md',
  className = '',
}) {
  const classes = ['ui-company-avatar', `ui-company-avatar--${size}`, className]
    .filter(Boolean)
    .join(' ')

  return (
    <span className={classes} aria-hidden="true">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt=""
          className="ui-company-avatar__img"
          loading="lazy"
        />
      ) : (
        getCompanyInitials(name)
      )}
    </span>
  )
}
