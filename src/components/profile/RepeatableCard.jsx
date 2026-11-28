import { useTranslation } from 'react-i18next'

export default function RepeatableCard({
  title,
  subtitle,
  isExpanded,
  onToggle,
  onMoveUp,
  onMoveDown,
  onRemove,
  canMoveUp,
  canMoveDown,
  children,
}) {
  const { t } = useTranslation()

  return (
    <div className={`profile-repeat-card ${isExpanded ? 'profile-repeat-card--expanded' : ''}`}>
      <div className="profile-repeat-card__header" onClick={onToggle}>
        <div className="profile-repeat-card__summary">
          <strong className="profile-repeat-card__title">{title}</strong>
          {subtitle && <span className="profile-repeat-card__subtitle">{subtitle}</span>}
        </div>

        <div className="profile-repeat-card__controls" onClick={(e) => e.stopPropagation()}>
          {(canMoveUp || canMoveDown) && (
            <>
              <button
                type="button"
                className="profile-repeat-card__icon-btn"
                onClick={onMoveUp}
                disabled={!canMoveUp}
                title={t('profile.move_up', { defaultValue: 'Mută mai sus' })}
                aria-label={t('profile.move_up', { defaultValue: 'Mută mai sus' })}
              >
                ↑
              </button>
              <button
                type="button"
                className="profile-repeat-card__icon-btn"
                onClick={onMoveDown}
                disabled={!canMoveDown}
                title={t('profile.move_down', { defaultValue: 'Mută mai jos' })}
                aria-label={t('profile.move_down', { defaultValue: 'Mută mai jos' })}
              >
                ↓
              </button>
            </>
          )}
          <button
            type="button"
            className="profile-repeat-card__toggle-btn"
            onClick={onToggle}
            aria-expanded={isExpanded}
          >
            {isExpanded
              ? t('profile.collapse', { defaultValue: 'Restrânge' })
              : t('profile.edit', { defaultValue: 'Editează' })}
          </button>
          <button
            type="button"
            className="profile-repeat-card__delete-btn"
            onClick={onRemove}
            title={t('profile.delete', { defaultValue: 'Șterge' })}
            aria-label={t('profile.delete', { defaultValue: 'Șterge' })}
          >
            ✕
          </button>
        </div>
      </div>

      {isExpanded && <div className="profile-repeat-card__body">{children}</div>}
    </div>
  )
}
