import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import RepeatableCard from './RepeatableCard'
import {
  CURRENT_YEAR,
  EDUCATION_LEVELS,
  getEducationLevelLabel,
  moveArrayItem,
} from '../../lib/profileHelpers'

export default function EducationSection({ education, setEducation, onDeleteItem }) {
  const { t } = useTranslation()
  const [expandedIdx, setExpandedIdx] = useState(0)

  const addEdu = () => {
    setEducation([{ level: '', school: '', degree: '', start_year: '', end_year: '' }, ...education])
    setExpandedIdx(0)
  }

  const updateEdu = (index, field, value) => {
    setEducation((items) => items.map((item, i) => (i === index ? { ...item, [field]: value } : item)))
  }

  const moveEdu = (index, direction) => {
    setEducation((items) => moveArrayItem(items, index, direction))
    if (expandedIdx === index) setExpandedIdx(index + direction)
  }

  return (
    <div id="education">
      <button
        type="button"
        onClick={addEdu}
        className="auth-btn auth-btn--secondary"
        style={{ width: 'auto', padding: '8px 16px', marginBottom: '24px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
      >
        <span>+</span> {t('profile.add_education')}
      </button>

      {education.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px', background: 'var(--c-bg)', borderRadius: '8px', color: 'var(--c-text-secondary)' }}>
          {t('profile.empty_education')}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {education.map((edu, idx) => {
            const levelLabel = getEducationLevelLabel(edu.level, t)
            const years = edu.start_year || edu.end_year ? `${edu.start_year || '?'} — ${edu.end_year || '?'}` : ''
            const summaryTitle =
              edu.degree?.trim() ||
              edu.school?.trim() ||
              levelLabel ||
              t('profile.untitled_education', { defaultValue: 'Untitled education' })
            const summarySub = [levelLabel, edu.degree ? edu.school : '', years].filter(Boolean).join(' • ')

            return (
              <RepeatableCard
                key={idx}
                title={summaryTitle}
                subtitle={summarySub}
                isExpanded={expandedIdx === idx}
                onToggle={() => setExpandedIdx(expandedIdx === idx ? null : idx)}
                onMoveUp={() => moveEdu(idx, -1)}
                onMoveDown={() => moveEdu(idx, 1)}
                canMoveUp={idx > 0}
                canMoveDown={idx < education.length - 1}
                onRemove={() => onDeleteItem('education', edu, idx, summaryTitle)}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label className="profile-label" htmlFor={`edu-level-${idx}`}>
                      {t('profile.education_level', { defaultValue: 'Education level' })}
                    </label>
                    <select
                      id={`edu-level-${idx}`}
                      className="profile-input"
                      value={edu.level || ''}
                      onChange={(e) => updateEdu(idx, 'level', e.target.value)}
                    >
                      <option value="">
                        {t('profile.select_education_level', { defaultValue: 'Select education level...' })}
                      </option>
                      {EDUCATION_LEVELS.map((lvl) => (
                        <option key={lvl.value} value={lvl.value}>
                          {t(lvl.key, { defaultValue: lvl.fallback })}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={{ gridColumn: '1 / -1' }}>
                    <label className="profile-label" htmlFor={`edu-school-${idx}`}>{t('profile.school')}</label>
                    <input
                      id={`edu-school-${idx}`}
                      type="text"
                      className="profile-input"
                      value={edu.school || ''}
                      onChange={(e) => updateEdu(idx, 'school', e.target.value)}
                      placeholder={t('profile.school_placeholder')}
                    />
                  </div>

                  <div style={{ gridColumn: '1 / -1' }}>
                    <label className="profile-label" htmlFor={`edu-degree-${idx}`}>{t('profile.degree')}</label>
                    <input
                      id={`edu-degree-${idx}`}
                      type="text"
                      className="profile-input"
                      value={edu.degree || ''}
                      onChange={(e) => updateEdu(idx, 'degree', e.target.value)}
                      placeholder={t('profile.degree_placeholder')}
                    />
                  </div>

                  <div>
                    <label className="profile-label" htmlFor={`edu-start-${idx}`}>{t('profile.start_year')}</label>
                    <input
                      id={`edu-start-${idx}`}
                      type="number"
                      className="profile-input"
                      min="1900"
                      max={CURRENT_YEAR + 10}
                      step="1"
                      value={edu.start_year || ''}
                      onChange={(e) => updateEdu(idx, 'start_year', e.target.value)}
                      placeholder="2020"
                    />
                  </div>

                  <div>
                    <label className="profile-label" htmlFor={`edu-end-${idx}`}>{t('profile.graduation_year')}</label>
                    <input
                      id={`edu-end-${idx}`}
                      type="number"
                      className="profile-input"
                      min={edu.start_year || '1900'}
                      max={CURRENT_YEAR + 10}
                      step="1"
                      value={edu.end_year || ''}
                      onChange={(e) => updateEdu(idx, 'end_year', e.target.value)}
                      placeholder="2024"
                    />
                  </div>

                  <p className="profile-field-hint" style={{ gridColumn: '1 / -1' }}>
                    {t('profile.education_year_hint', { maxYear: CURRENT_YEAR + 10 })}
                  </p>
                </div>
              </RepeatableCard>
            )
          })}
        </div>
      )}
    </div>
  )
}
