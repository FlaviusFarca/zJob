import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  LANGUAGE_LEVELS,
  getCommonLanguages,
  getSkillSuggestions,
  normalizeLanguageLevel,
  normalizeUrl,
} from '../../lib/profileHelpers'

export default function SkillsSection({ skills, setSkills, languages, setLanguages, onDeleteItem }) {
  const { t } = useTranslation()
  const [skillInput, setSkillInput] = useState('')

  const addSkill = (rawValue) => {
    const candidates = rawValue
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    if (!candidates.length) return

    setSkills((prev) => {
      const existingLower = new Set(prev.map((item) => item.toLowerCase()))
      const additions = candidates.filter((item) => !existingLower.has(item.toLowerCase()))
      return [...prev, ...additions]
    })
    setSkillInput('')
  }

  const removeSkill = (skillToRemove) => {
    setSkills((prev) => prev.filter((item) => item !== skillToRemove))
  }

  const handleSkillKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      addSkill(skillInput)
    } else if (e.key === 'Backspace' && !skillInput && skills.length > 0) {
      removeSkill(skills[skills.length - 1])
    }
  }

  const availableSuggestions = getSkillSuggestions(t).filter(
    (suggestion) => !skills.some((existing) => existing.toLowerCase() === suggestion.toLowerCase())
  )
  const commonLanguages = getCommonLanguages(t)

  const addLang = () => setLanguages([{ language: '', level: 'A1', certificate_url: '' }, ...languages])
  const updateLang = (index, field, value) =>
    setLanguages((items) => items.map((item, i) => (i === index ? { ...item, [field]: value } : item)))

  return (
    <div id="skills" style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>
      <div>
        <h3 style={{ margin: '0 0 8px', fontSize: '18px' }}>{t('profile.skills_tags')}</h3>
        <p style={{ fontSize: '14px', color: 'var(--c-text-secondary)', marginBottom: '16px' }}>
          {t('profile.skills_chips_hint', {
            defaultValue: 'Tastează o abilitate și apasă Enter sau virgulă pentru a o adăuga.',
          })}
        </p>

        <div className="profile-chips-box" onClick={() => document.getElementById('skill-chip-input')?.focus()}>
          {skills.map((skill) => (
            <span key={skill} className="profile-skill-chip">
              {skill}
              <button
                type="button"
                onClick={() => removeSkill(skill)}
                className="profile-skill-chip__remove"
                aria-label={`${t('profile.delete', { defaultValue: 'Șterge' })} ${skill}`}
              >
                ×
              </button>
            </span>
          ))}
          <input
            id="skill-chip-input"
            type="text"
            value={skillInput}
            onChange={(e) => setSkillInput(e.target.value)}
            onKeyDown={handleSkillKeyDown}
            onBlur={() => addSkill(skillInput)}
            placeholder={
              skills.length === 0
                ? t('profile.skills_placeholder', { defaultValue: 'ex. React, Excel, Comunicare...' })
                : t('profile.add_another_skill', { defaultValue: 'Adaugă altă abilitate...' })
            }
            className="profile-chips-box__input"
          />
        </div>

        {availableSuggestions.length > 0 && (
          <div style={{ marginTop: '14px' }}>
            <span className="profile-field-hint" style={{ display: 'block', marginBottom: '8px' }}>
              {t('profile.skill_suggestions_label', { defaultValue: 'Sugestii rapide:' })}
            </span>
            <div className="profile-pill-group">
              {availableSuggestions.slice(0, 10).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  className="profile-suggestion-chip"
                  onClick={() => addSkill(suggestion)}
                >
                  + {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 style={{ margin: 0, fontSize: '18px' }}>{t('profile.languages')}</h3>
          <button
            type="button"
            onClick={addLang}
            className="auth-btn auth-btn--secondary"
            style={{ width: 'auto', padding: '6px 12px', fontSize: '13px' }}
          >
            + {t('profile.add')}
          </button>
        </div>

        <datalist id="common-languages-list">
          {commonLanguages.map((lang) => (
            <option key={lang} value={lang} />
          ))}
        </datalist>

        {languages.length === 0 ? (
          <div style={{ padding: '20px', background: 'var(--c-bg)', borderRadius: '8px', color: 'var(--c-text-secondary)', fontSize: '14px' }}>
            {t('profile.empty_languages')}
          </div>
        ) : (
          <div className="profile-languages-grid">
            {languages.map((lang, idx) => (
              <div key={idx} className="profile-language-card">
                <button
                  type="button"
                  onClick={() => onDeleteItem('languages', lang, idx, lang.language || t('profile.language'))}
                  className="profile-repeat-card__delete-btn profile-language-card__delete"
                  title={t('profile.delete', { defaultValue: 'Delete' })}
                  aria-label={t('profile.remove_language')}
                >
                  ✕
                </button>
                <div>
                  <label className="profile-label">{t('profile.language')}</label>
                  <input
                    type="text"
                    list="common-languages-list"
                    className="profile-input"
                    value={lang.language || ''}
                    onChange={(e) => updateLang(idx, 'language', e.target.value)}
                    placeholder={t('profile.language_placeholder')}
                  />
                </div>
                <div>
                  <label className="profile-label">{t('profile.language_level')}</label>
                  <select
                    className="profile-input"
                    value={normalizeLanguageLevel(lang.level)}
                    onChange={(e) => updateLang(idx, 'level', e.target.value)}
                  >
                    {LANGUAGE_LEVELS.map((level) => (
                      <option key={level} value={level}>
                        {level === 'Nativ' ? t('profile.native') : level}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="profile-language-card__certificate">
                  <label className="profile-label">
                    {t('profile.certificate_link')} <span className="profile-optional-label">{t('profile.optional')}</span>
                  </label>
                  <input
                    type="url"
                    className="profile-input"
                    value={lang.certificate_url || ''}
                    onChange={(e) => updateLang(idx, 'certificate_url', e.target.value)}
                    onBlur={(e) => updateLang(idx, 'certificate_url', normalizeUrl(e.target.value))}
                    placeholder="https://..."
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
