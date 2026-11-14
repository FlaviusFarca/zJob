import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import RepeatableCard from './RepeatableCard'
import { CURRENT_YEAR, formatMonth, moveArrayItem, normalizeUrl } from '../../lib/profileHelpers'

export default function ProjectsSection({ projects, setProjects, onDeleteItem, language }) {
  const { t } = useTranslation()
  const [expandedIdx, setExpandedIdx] = useState(0)

  const addProject = () => {
    setProjects([
      { title: '', link: '', description: '', technologies: '', start_date: '', end_date: '', is_ongoing: false },
      ...projects,
    ])
    setExpandedIdx(0)
  }

  const updateProject = (index, field, value) => {
    setProjects((items) => items.map((item, i) => (i === index ? { ...item, [field]: value } : item)))
  }

  const moveProject = (index, direction) => {
    setProjects((items) => moveArrayItem(items, index, direction))
    if (expandedIdx === index) setExpandedIdx(index + direction)
  }

  return (
    <div id="projects">
      <button
        type="button"
        onClick={addProject}
        className="auth-btn auth-btn--secondary"
        style={{ width: 'auto', padding: '8px 16px', marginBottom: '24px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
      >
        <span>+</span> {t('profile.add_project')}
      </button>

      {projects.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px', background: 'var(--c-bg)', borderRadius: '8px', color: 'var(--c-text-secondary)' }}>
          {t('profile.empty_projects')}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {projects.map((proj, idx) => {
            const period = proj.start_date
              ? `${formatMonth(proj.start_date, language)} — ${proj.is_ongoing ? t('profile.ongoing') : formatMonth(proj.end_date, language) || '?'}`
              : ''
            const summaryTitle = proj.title?.trim() || t('profile.untitled_project', { defaultValue: 'Proiect necompletat' })
            const summarySub = [proj.technologies, period].filter(Boolean).join(' • ')

            return (
              <RepeatableCard
                key={idx}
                title={summaryTitle}
                subtitle={summarySub}
                isExpanded={expandedIdx === idx}
                onToggle={() => setExpandedIdx(expandedIdx === idx ? null : idx)}
                onMoveUp={() => moveProject(idx, -1)}
                onMoveDown={() => moveProject(idx, 1)}
                canMoveUp={idx > 0}
                canMoveDown={idx < projects.length - 1}
                onRemove={() => onDeleteItem('projects', proj, idx, summaryTitle)}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                  <div>
                    <label className="profile-label">{t('profile.project_title')}</label>
                    <input
                      type="text"
                      className="profile-input"
                      value={proj.title}
                      onChange={(e) => updateProject(idx, 'title', e.target.value)}
                      placeholder={t('profile.project_title_placeholder')}
                    />
                  </div>
                  <div>
                    <label className="profile-label">{t('profile.project_link')}</label>
                    <input
                      type="url"
                      className="profile-input"
                      value={proj.link}
                      onChange={(e) => updateProject(idx, 'link', e.target.value)}
                      onBlur={(e) => updateProject(idx, 'link', normalizeUrl(e.target.value))}
                      placeholder="https://github.com/user/repo"
                    />
                  </div>
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label className="profile-label">{t('profile.technologies')}</label>
                  <input
                    type="text"
                    className="profile-input"
                    value={proj.technologies}
                    onChange={(e) => updateProject(idx, 'technologies', e.target.value)}
                    placeholder={t('profile.technologies_placeholder')}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '12px' }}>
                  <div>
                    <label className="profile-label">
                      {t('profile.project_start')} <span className="profile-optional-label">{t('profile.optional')}</span>
                    </label>
                    <input
                      type="month"
                      className="profile-input"
                      min="1900-01"
                      max={`${CURRENT_YEAR + 10}-12`}
                      value={proj.start_date || ''}
                      onChange={(e) => updateProject(idx, 'start_date', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="profile-label">
                      {t('profile.project_end')} <span className="profile-optional-label">{t('profile.optional')}</span>
                    </label>
                    <input
                      type="month"
                      className="profile-input"
                      min={proj.start_date || '1900-01'}
                      max={`${CURRENT_YEAR + 10}-12`}
                      value={proj.end_date || ''}
                      disabled={proj.is_ongoing}
                      onChange={(e) => updateProject(idx, 'end_date', e.target.value)}
                    />
                  </div>
                  <label className="profile-current-toggle" style={{ gridColumn: '1 / -1' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(proj.is_ongoing)}
                      onChange={(e) => {
                        updateProject(idx, 'is_ongoing', e.target.checked)
                        if (e.target.checked) updateProject(idx, 'end_date', '')
                      }}
                    />
                    <span>{t('profile.project_ongoing')}</span>
                  </label>
                </div>

                <div>
                  <label className="profile-label">{t('profile.short_description')}</label>
                  <textarea
                    className="profile-input"
                    rows={3}
                    value={proj.description}
                    onChange={(e) => updateProject(idx, 'description', e.target.value)}
                    placeholder={t('profile.project_description_placeholder')}
                  />
                </div>
              </RepeatableCard>
            )
          })}
        </div>
      )}
    </div>
  )
}
