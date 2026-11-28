import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import RepeatableCard from './RepeatableCard'
import { CURRENT_YEAR, formatMonth, moveArrayItem } from '../../lib/profileHelpers'

export default function ExperienceSection({
  workExperience,
  setWorkExperience,
  noExperience,
  onToggleNoExperience,
  onDeleteItem,
  language,
}) {
  const { t } = useTranslation()
  const [expandedIdx, setExpandedIdx] = useState(0)

  const addWork = () => {
    setWorkExperience([
      { role: '', company: '', start_date: '', end_date: '', is_current: false, description: '' },
      ...workExperience,
    ])
    setExpandedIdx(0)
  }

  const updateWork = (index, field, value) => {
    setWorkExperience((items) => items.map((item, i) => (i === index ? { ...item, [field]: value } : item)))
  }

  const moveWork = (index, direction) => {
    setWorkExperience((items) => moveArrayItem(items, index, direction))
    if (expandedIdx === index) setExpandedIdx(index + direction)
  }

  return (
    <div id="experience">
      <label className="profile-current-toggle" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px', cursor: 'pointer' }}>
        <input
          type="checkbox"
          checked={noExperience}
          onChange={(e) => onToggleNoExperience(e.target.checked)}
        />
        <span style={{ fontSize: '15px', fontWeight: 500, color: 'var(--c-dark)' }}>{t('profile.no_experience')}</span>
      </label>

      {noExperience ? (
        <div className="profile-empty-state">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4" />
            <path d="M12 8h.01" />
          </svg>
          <span>{t('profile.no_experience_note')}</span>
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={addWork}
            className="auth-btn auth-btn--secondary"
            style={{ width: 'auto', padding: '8px 16px', marginBottom: '24px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
          >
            <span>+</span> {t('profile.add_experience')}
          </button>

          {workExperience.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', background: 'var(--c-bg)', borderRadius: '8px', color: 'var(--c-text-secondary)' }}>
              {t('profile.empty_experience')}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {workExperience.map((work, idx) => {
                const isOngoing = work.is_current === true || (work.is_current === undefined && !work.end_date)
                const period = work.start_date
                  ? `${formatMonth(work.start_date, language)} — ${isOngoing ? t('profile.present') : formatMonth(work.end_date, language) || '?'}`
                  : ''
                const summaryTitle = work.role?.trim() || t('profile.untitled_role', { defaultValue: 'Poziție necompletată' })
                const summarySub = [work.company, period].filter(Boolean).join(' • ')

                return (
                  <RepeatableCard
                    key={idx}
                    title={summaryTitle}
                    subtitle={summarySub}
                    isExpanded={expandedIdx === idx}
                    onToggle={() => setExpandedIdx(expandedIdx === idx ? null : idx)}
                    onMoveUp={() => moveWork(idx, -1)}
                    onMoveDown={() => moveWork(idx, 1)}
                    canMoveUp={idx > 0}
                    canMoveDown={idx < workExperience.length - 1}
                    onRemove={() => onDeleteItem('experience', work, idx, summaryTitle)}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                      <div>
                        <label className="profile-label">{t('profile.role')}</label>
                        <input
                          type="text"
                          className="profile-input"
                          value={work.role}
                          onChange={(e) => updateWork(idx, 'role', e.target.value)}
                          placeholder={t('profile.role_placeholder')}
                        />
                      </div>
                      <div>
                        <label className="profile-label">{t('profile.company')}</label>
                        <input
                          type="text"
                          className="profile-input"
                          value={work.company}
                          onChange={(e) => updateWork(idx, 'company', e.target.value)}
                          placeholder={t('profile.company_placeholder')}
                        />
                      </div>
                      <div>
                        <label className="profile-label">{t('profile.start_date')}</label>
                        <input
                          type="month"
                          className="profile-input"
                          min="1900-01"
                          max={`${CURRENT_YEAR + 10}-12`}
                          value={work.start_date || ''}
                          onChange={(e) => updateWork(idx, 'start_date', e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="profile-label">{t('profile.end_date')}</label>
                        <input
                          type="month"
                          className="profile-input"
                          min={work.start_date || '1900-01'}
                          max={`${CURRENT_YEAR + 10}-12`}
                          value={work.end_date || ''}
                          disabled={isOngoing}
                          onChange={(e) => updateWork(idx, 'end_date', e.target.value)}
                        />
                      </div>
                      <label className="profile-current-toggle" style={{ gridColumn: '1 / -1' }}>
                        <input
                          type="checkbox"
                          checked={work.is_current ?? !work.end_date}
                          onChange={(e) => {
                            updateWork(idx, 'is_current', e.target.checked)
                            if (e.target.checked) updateWork(idx, 'end_date', '')
                          }}
                        />
                        <span>{t('profile.currently_work_here')}</span>
                      </label>
                    </div>
                    <div>
                      <label className="profile-label">{t('profile.responsibilities_description')}</label>
                      <textarea
                        className="profile-input"
                        rows={3}
                        value={work.description}
                        onChange={(e) => updateWork(idx, 'description', e.target.value)}
                        placeholder={t('profile.work_description_placeholder')}
                      />
                    </div>
                  </RepeatableCard>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
