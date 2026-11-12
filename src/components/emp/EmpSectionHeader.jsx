export default function EmpSectionHeader({ title, subtitle, action, actionLabel }) {
  return (
    <div className="emp-section-header">
      <div className="emp-section-header__left">
        <h2 className="emp-section-header__title">{title}</h2>
        {subtitle && <p className="emp-section-header__subtitle">{subtitle}</p>}
      </div>
      <div className="emp-section-header__right">
        {action}
        {actionLabel && !action && (
          <button className="emp-btn emp-btn--primary">{actionLabel}</button>
        )}
      </div>
    </div>
  )
}
