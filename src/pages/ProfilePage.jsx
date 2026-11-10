import { useState, useCallback, useEffect } from 'react'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

const CURRENT_YEAR = new Date().getFullYear()
const LANGUAGE_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'Nativ']

function normalizeLanguageLevel(level) {
  const legacyLevels = {
    'Incepator': 'A1', 'Începător': 'A1', 'Mediu': 'B1', 'Avansat': 'C1', 'Fluent': 'C2'
  }
  const normalized = legacyLevels[level] || level
  return LANGUAGE_LEVELS.includes(normalized) ? normalized : 'A1'
}

function isValidYear(value, maxYear = CURRENT_YEAR + 10) {
  if (value === '' || value === null || value === undefined) return true
  return /^\d{4}$/.test(String(value)) && Number(value) >= 1900 && Number(value) <= maxYear
}

function isValidMonth(value) {
  if (!value) return true
  const match = /^(\d{4})-(\d{2})$/.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  return year >= 1900 && year <= CURRENT_YEAR + 10 && month >= 1 && month <= 12
}

function isValidOptionalUrl(value) {
  if (!value?.trim()) return true
  try {
    const url = new URL(value.trim())
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function formatMonth(value, language = 'ro') {
  if (!value) return ''
  const [year, month] = value.split('-').map(Number)
  return new Date(year, month - 1, 1).toLocaleDateString(language === 'en' ? 'en-GB' : 'ro-RO', { month: 'long', year: 'numeric' })
}

function capitalizeName(value) {
  return value
    .trim()
    .toLocaleLowerCase('ro-RO')
    .replace(/(^|[\s-])([\p{L}])/gu, (_, separator, letter) => `${separator}${letter.toLocaleUpperCase('ro-RO')}`)
}

export default function ProfilePage() {
  const { profile, signOut } = useAuth()
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const language = i18n.resolvedLanguage?.split('-')[0] || 'ro'
  const formatProfileMonth = value => formatMonth(value, language)

  const [activeSection, setActiveSection] = useState('personal')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  // Basic Info
  const [firstName, setFirstName] = useState(profile?.first_name || '')
  const [lastName, setLastName] = useState(profile?.last_name || '')
  const [username, setUsername] = useState(profile?.username || '')
  const [aboutMe, setAboutMe] = useState(profile?.about_me || '')
  const [experienceLevel, setExperienceLevel] = useState(profile?.experience_level || 'entry')
  const [activeFromHash, setActiveFromHash] = useState(null)

  // JSON Arrays
  const [skillsStr, setSkillsStr] = useState(profile?.skills ? profile.skills.join(', ') : '')
  const [workExperience, setWorkExperience] = useState(profile?.work_experience || [])
  const [noExperience, setNoExperience] = useState(false)
  const [education, setEducation] = useState(profile?.education || [])
  const [languages, setLanguages] = useState((profile?.languages || []).map(lang => ({ ...lang, level: normalizeLanguageLevel(lang.level) })))
  const [certifications, setCertifications] = useState(profile?.certifications || [])
  const [projects, setProjects] = useState(profile?.projects || [])

  // Preview modal
  const [showPreview, setShowPreview] = useState(false)

  // Sync profile data on mount or if profile changes
  useEffect(() => {
    if (profile) {
      setFirstName(profile.first_name || '')
      setLastName(profile.last_name || '')
      setUsername(profile.username || '')
      setAboutMe(profile.about_me || '')
      setExperienceLevel(profile.experience_level || 'entry')
      setSkillsStr(profile.skills ? profile.skills.join(', ') : '')
      setWorkExperience(profile.work_experience || [])
      setNoExperience(Array.isArray(profile.work_experience) && profile.work_experience.length === 0)
      setEducation(profile.education || [])
      setLanguages((profile.languages || []).map(lang => ({ ...lang, level: normalizeLanguageLevel(lang.level) })))
      setCertifications(profile.certifications || [])
      setProjects(profile.projects || [])
    }

    const hash = window.location.hash.replace('#', '')
    const validSections = ['personal', 'experience', 'education', 'certifications', 'projects', 'skills', 'pdf']
    if (hash && validSections.includes(hash) && !activeFromHash) {
      setActiveFromHash(hash)
      setActiveSection(hash)
    }
  }, [profile, activeFromHash])

  const getInitials = () => {
    if (!profile) return 'U'
    return `${profile.first_name?.[0] || ''}${profile.last_name?.[0] || ''}`.toUpperCase()
  }

  const handleSave = async () => {
    setMessage('')
    setError('')

    const invalidEducation = education.some(item =>
      !isValidYear(item.start_year) || !isValidYear(item.end_year) ||
      (item.start_year && item.end_year && Number(item.end_year) < Number(item.start_year))
    )
    if (invalidEducation) {
      setActiveSection('education')
      setError(t('profile.validation_education_years', { maxYear: CURRENT_YEAR + 10 }))
      return
    }

    const invalidCertification = certifications.some(item =>
      !isValidYear(item.year, CURRENT_YEAR) || !isValidOptionalUrl(item.certificate_url)
    )
    if (invalidCertification) {
      setActiveSection('certifications')
      setError(t('profile.validation_certification', { currentYear: CURRENT_YEAR }))
      return
    }

    const invalidWork = workExperience.some(item => {
      const ongoing = item.is_current === true || (item.is_current === undefined && !item.end_date)
      return !isValidMonth(item.start_date) || (!ongoing && !isValidMonth(item.end_date)) ||
        (!ongoing && item.start_date && item.end_date && item.end_date < item.start_date)
    })
    if (invalidWork) {
      setActiveSection('experience')
      setError(t('profile.validation_experience_dates'))
      return
    }

    const invalidProject = projects.some(item =>
      !isValidMonth(item.start_date) || (!item.is_ongoing && !isValidMonth(item.end_date)) ||
      (!item.is_ongoing && item.start_date && item.end_date && item.end_date < item.start_date)
    )
    if (invalidProject) {
      setActiveSection('projects')
      setError(t('profile.validation_project_dates'))
      return
    }

    const invalidLanguageCertificate = languages.some(item => !isValidOptionalUrl(item.certificate_url))
    if (invalidLanguageCertificate) {
      setActiveSection('skills')
      setError(t('profile.validation_language_certificate'))
      return
    }

    setSaving(true)

    const normalizedFirstName = capitalizeName(firstName)
    const normalizedLastName = capitalizeName(lastName)
    setFirstName(normalizedFirstName)
    setLastName(normalizedLastName)

    const skillsArray = skillsStr.split(',').map(s => s.trim()).filter(Boolean)

    const finalWorkExperience = noExperience ? [] : workExperience

    const { error: updateError } = await supabase
      .from('profiles')
      .update({ 
        first_name: normalizedFirstName,
        last_name: normalizedLastName,
        username: username || null,
        about_me: aboutMe,
        skills: skillsArray,
        experience_level: experienceLevel,
        work_experience: finalWorkExperience,
        education: education,
        languages: languages,
        certifications: certifications,
        projects: projects
      })
      .eq('id', profile?.id)

    if (updateError) {
      setError(updateError.message)
    } else {
      setMessage(t('profile.save_success'))
      setTimeout(() => setMessage(''), 3000)
    }
    setSaving(false)
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/')
  }

  // Helpers for Array state
  const addWork = () => setWorkExperience([{ role: '', company: '', start_date: '', end_date: '', is_current: false, description: '' }, ...workExperience])
  const updateWork = (index, field, value) => setWorkExperience(items => items.map((item, i) => i === index ? { ...item, [field]: value } : item))
  const removeWork = (index) => setWorkExperience(workExperience.filter((_, i) => i !== index))

  const addEdu = () => setEducation([{ school: '', degree: '', start_year: '', end_year: '' }, ...education])
  const updateEdu = (index, field, value) => setEducation(items => items.map((item, i) => i === index ? { ...item, [field]: value } : item))
  const removeEdu = (index) => setEducation(education.filter((_, i) => i !== index))

  const addLang = () => setLanguages([{ language: '', level: 'A1', certificate_url: '' }, ...languages])
  const updateLang = (index, field, value) => setLanguages(items => items.map((item, i) => i === index ? { ...item, [field]: value } : item))
  const removeLang = (index) => setLanguages(languages.filter((_, i) => i !== index))

  const addCert = () => setCertifications([{ name: '', issuer: '', year: '', certificate_url: '' }, ...certifications])
  const updateCert = (index, field, value) => setCertifications(items => items.map((item, i) => i === index ? { ...item, [field]: value } : item))
  const removeCert = (index) => setCertifications(certifications.filter((_, i) => i !== index))

  const addProject = () => setProjects([{ title: '', link: '', description: '', technologies: '', start_date: '', end_date: '', is_ongoing: false }, ...projects])
  const updateProject = (index, field, value) => setProjects(items => items.map((item, i) => i === index ? { ...item, [field]: value } : item))
  const removeProject = (index) => setProjects(projects.filter((_, i) => i !== index))

  const isCandidate = profile.role === 'candidat'

  // CV Score calculation (0-100)
  const cvScore = (() => {
    if (!isCandidate) return null
    let score = 0
    const skills = skillsStr.split(',').map(s => s.trim()).filter(Boolean)
    if (firstName && lastName) score += 10
    if (aboutMe?.trim().length >= 50) score += 20
    if (workExperience.length > 0) score += 20
    if (education.length > 0) score += 15
    if (skills.length >= 3) score += 15
    if (languages.length > 0) score += 10
    if (profile?.cv_url || certifications.length > 0) score += 10
    return score
  })()

  const cvScoreColor = cvScore >= 80 ? '#059669' : cvScore >= 50 ? '#f59e0b' : '#dc2626'
  const cvScoreLabel = cvScore >= 80 ? t('profile.score_complete') : cvScore >= 50 ? t('profile.score_partial') : t('profile.score_incomplete')

  if (!profile) return <div className="dash-loading">{t('profile.loading')}</div>

  const navItems = [
    { id: 'personal', label: t('profile.nav.personal') },
    ...(isCandidate ? [
      { id: 'experience', label: t('profile.nav.experience') },
      { id: 'education', label: t('profile.nav.education') },
      { id: 'certifications', label: t('profile.nav.certifications') },
      { id: 'projects', label: t('profile.nav.projects') },
      { id: 'skills', label: t('profile.nav.skills') },
      { id: 'pdf', label: t('profile.nav.pdf') }
    ] : [])
  ]

  return (
    <>
    <div className="profile-page-layout">
      
      {/* Sidebar Navigation */}
      <aside className="profile-sidebar">
        
        <div className="profile-sidebar__identity">
          <div className="profile-sidebar__avatar">
            {getInitials()}
          </div>
          <h2 className="profile-sidebar__name">{firstName} {lastName}</h2>
          <div className="profile-sidebar__role">{profile.role === 'candidat' ? t('dashboard.candidate') : profile.role === 'angajator' ? t('dashboard.employer') : profile.role}</div>
        </div>

        {/* CV Score — only for candidates */}
        {isCandidate && cvScore !== null && (
          <div className="profile-sidebar__score">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--c-dark)' }}>{t('profile.cv_score')}</span>
              <span style={{ fontSize: '13px', fontWeight: 700, color: cvScoreColor }}>{cvScore}%</span>
            </div>
            <div style={{ height: '8px', background: '#e2e8f0', borderRadius: '99px', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${cvScore}%`, background: cvScoreColor, borderRadius: '99px', transition: 'width 0.4s ease' }} />
            </div>
            <div style={{ fontSize: '12px', color: cvScoreColor, fontWeight: 600, marginTop: '6px' }}>{cvScoreLabel}</div>
          </div>
        )}

        <nav className="profile-nav" aria-label={t('profile.nav_label')}>
          {navItems.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`profile-nav__item ${activeSection === item.id ? 'profile-nav__item--active' : ''}`}
              aria-current={activeSection === item.id ? 'page' : undefined}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="profile-sidebar__footer">
          <button onClick={handleSignOut} className="profile-signout">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 17l5-5-5-5M15 12H3" />
              <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
            </svg>
            {t('profile.sign_out')}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="profile-content">
        
        {message && <div className="auth-alert auth-alert--success" style={{ marginBottom: '24px' }}>{message}</div>}
        {error && <div className="auth-alert auth-alert--error" style={{ marginBottom: '24px' }}>{error}</div>}

        <div className="profile-content__header">
          <h1 className="profile-content__title">
            {navItems.find(i => i.id === activeSection)?.label}
          </h1>
          <div className="profile-content__actions">
            {isCandidate && (
              <button
                onClick={() => setShowPreview(true)}
                className="auth-btn auth-btn--secondary"
                style={{ width: 'auto', padding: '10px 20px' }}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
                  <circle cx="12" cy="12" r="2.5" />
                </svg>
                {t('profile.preview_cv')}
              </button>
            )}
            {activeSection !== 'pdf' && (
              <button onClick={handleSave} className="auth-btn auth-btn--primary" style={{ width: 'auto', padding: '10px 24px' }} disabled={saving}>
                {saving ? t('profile.saving') : t('profile.save_profile')}
              </button>
            )}
          </div>
        </div>

        {/* SECTION: Personal */}
        {activeSection === 'personal' && (
          <div className="profile-section" id="personal">
            <h2 className="profile-section__title">{t('profile.personal_title')}</h2>
            
            <div className="profile-public-link">
              <label className="profile-form__label" htmlFor="profile-username">
                {t('profile.public_link_label')}
              </label>
              <div className="profile-public-link__row">
                <div className="profile-public-link__prefix">
                  zjob.ro/p/
                </div>
                <input 
                  id="profile-username"
                  type="text" 
                  value={username} 
                  onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  placeholder={t('profile.username_placeholder')}
                  className="profile-form__input profile-public-link__input"
                />
              </div>
              <p className="profile-public-link__hint">{t('profile.public_link_hint')}</p>
              {profile?.username && (
                <div className="profile-public-link__preview">
                  <a href={`/p/${profile.username}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: '13px', color: 'var(--c-accent)', fontWeight: 600, textDecoration: 'none' }}>
                    {t('profile.view_public_profile')}
                  </a>
                </div>
              )}
            </div>

            <div className="profile-form__grid">
              <div className="profile-form__group">
                <label className="profile-form__label" htmlFor="profile-first-name">{t('profile.first_name')}</label>
                <input id="profile-first-name" type="text" value={firstName} onChange={e => setFirstName(e.target.value)} onBlur={e => setFirstName(capitalizeName(e.target.value))} className="profile-form__input" />
              </div>
              <div className="profile-form__group">
                <label className="profile-form__label" htmlFor="profile-last-name">{t('profile.last_name')}</label>
                <input id="profile-last-name" type="text" value={lastName} onChange={e => setLastName(e.target.value)} onBlur={e => setLastName(capitalizeName(e.target.value))} className="profile-form__input" />
              </div>
            </div>
            
            {isCandidate && (
              <>
                <div className="profile-form__group">
                  <label className="profile-label" htmlFor="profile-about">{t('profile.professional_summary')}</label>
                  <textarea id="profile-about" className="profile-input" rows={5} value={aboutMe} onChange={e => setAboutMe(e.target.value)} placeholder={t('profile.summary_placeholder')} />
                </div>
                <div className="profile-form__group">
                  <label className="profile-label" htmlFor="profile-experience-level">{t('profile.experience_level')}</label>
                  <select id="profile-experience-level" className="profile-input" value={experienceLevel} onChange={e => setExperienceLevel(e.target.value)}>
                    <option value="fara experienta">{t('profile.level_no_experience')}</option>
                    <option value="entry">{t('profile.level_entry')}</option>
                    <option value="mid">{t('profile.level_mid')}</option>
                    <option value="senior">{t('profile.level_senior')}</option>
                    <option value="executiv">{t('profile.level_executive')}</option>
                  </select>
                </div>
              </>
            )}
          </div>
        )}

        {/* SECTION: Experience */}
        {activeSection === 'experience' && (
          <div id="experience">
            <label className="profile-current-toggle" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={noExperience}
                onChange={e => {
                  setNoExperience(e.target.checked)
                  if (e.target.checked) setWorkExperience([])
                }}
              />
              <span style={{ fontSize: '15px', fontWeight: 500, color: 'var(--c-dark)' }}>{t('profile.no_experience')}</span>
            </label>
            {noExperience ? (
              <div style={{ textAlign: 'center', padding: '40px', background: 'var(--c-bg)', borderRadius: '8px', color: 'var(--c-text-secondary)' }}>{t('profile.no_experience_note')}</div>
            ) : (
              <>
                <button onClick={addWork} className="auth-btn auth-btn--secondary" style={{ width: 'auto', padding: '8px 16px', marginBottom: '24px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <span>+</span> {t('profile.add_experience')}
                </button>

                {workExperience.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '40px', background: 'var(--c-bg)', borderRadius: '8px', color: 'var(--c-text-secondary)' }}>{t('profile.empty_experience')}</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
                    {workExperience.map((work, idx) => (
                      <div key={idx} style={{ padding: '24px', border: '1px solid var(--c-border)', borderRadius: '12px', background: '#f8fafc', position: 'relative' }}>
                        <button onClick={() => removeWork(idx)} style={{ position: 'absolute', top: '16px', right: '16px', background: '#fef2f2', color: '#dc2626', border: 'none', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
                        
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                          <div>
                            <label className="profile-label">{t('profile.role')}</label>
                            <input type="text" className="profile-input" value={work.role} onChange={e => updateWork(idx, 'role', e.target.value)} placeholder={t('profile.role_placeholder')} />
                          </div>
                          <div>
                            <label className="profile-label">{t('profile.company')}</label>
                            <input type="text" className="profile-input" value={work.company} onChange={e => updateWork(idx, 'company', e.target.value)} placeholder={t('profile.company_placeholder')} />
                          </div>
                          <div>
                            <label className="profile-label">{t('profile.start_date')}</label>
                            <input type="month" className="profile-input" min="1900-01" max={`${CURRENT_YEAR + 10}-12`} value={work.start_date || ''} onChange={e => updateWork(idx, 'start_date', e.target.value)} />
                          </div>
                          <div>
                            <label className="profile-label">{t('profile.end_date')}</label>
                            <input type="month" className="profile-input" min={work.start_date || '1900-01'} max={`${CURRENT_YEAR + 10}-12`} value={work.end_date || ''} disabled={work.is_current === true || (work.is_current === undefined && !work.end_date)} onChange={e => updateWork(idx, 'end_date', e.target.value)} />
                          </div>
                          <label className="profile-current-toggle">
                            <input
                              type="checkbox"
                              checked={work.is_current ?? !work.end_date}
                              onChange={e => {
                                updateWork(idx, 'is_current', e.target.checked)
                                if (e.target.checked) updateWork(idx, 'end_date', '')
                              }}
                            />
                            <span>{t('profile.currently_work_here')}</span>
                          </label>
                        </div>
                        <div>
                          <label className="profile-label">{t('profile.responsibilities_description')}</label>
                          <textarea className="profile-input" rows={3} value={work.description} onChange={e => updateWork(idx, 'description', e.target.value)} placeholder={t('profile.work_description_placeholder')} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* SECTION: Education */}
        {activeSection === 'education' && (
          <div id="education">
            <button onClick={addEdu} className="auth-btn auth-btn--secondary" style={{ width: 'auto', padding: '8px 16px', marginBottom: '24px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span>+</span> {t('profile.add_education')}
            </button>

            {education.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px', background: 'var(--c-bg)', borderRadius: '8px', color: 'var(--c-text-secondary)' }}>{t('profile.empty_education')}</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
                {education.map((edu, idx) => (
                  <div key={idx} style={{ padding: '24px', border: '1px solid var(--c-border)', borderRadius: '12px', background: '#f8fafc', position: 'relative' }}>
                    <button onClick={() => removeEdu(idx)} style={{ position: 'absolute', top: '16px', right: '16px', background: '#fef2f2', color: '#dc2626', border: 'none', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
                    
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                      <div style={{ gridColumn: '1 / -1' }}>
                        <label className="profile-label">{t('profile.school')}</label>
                        <input type="text" className="profile-input" value={edu.school} onChange={e => updateEdu(idx, 'school', e.target.value)} placeholder={t('profile.school_placeholder')} />
                      </div>
                      <div style={{ gridColumn: '1 / -1' }}>
                        <label className="profile-label">{t('profile.degree')}</label>
                        <input type="text" className="profile-input" value={edu.degree} onChange={e => updateEdu(idx, 'degree', e.target.value)} placeholder={t('profile.degree_placeholder')} />
                      </div>
                      <div>
                        <label className="profile-label">{t('profile.start_year')}</label>
                        <input type="number" className="profile-input" min="1900" max={CURRENT_YEAR + 10} step="1" value={edu.start_year || ''} onChange={e => updateEdu(idx, 'start_year', e.target.value)} placeholder="2018" />
                      </div>
                      <div>
                        <label className="profile-label">{t('profile.graduation_year')}</label>
                        <input type="number" className="profile-input" min={edu.start_year || '1900'} max={CURRENT_YEAR + 10} step="1" value={edu.end_year || ''} onChange={e => updateEdu(idx, 'end_year', e.target.value)} placeholder="2022" />
                      </div>
                      <p className="profile-field-hint" style={{ gridColumn: '1 / -1' }}>{t('profile.education_year_hint', { maxYear: CURRENT_YEAR + 10 })}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECTION: Certifications */}
        {activeSection === 'certifications' && (
          <div id="certifications">
            <button onClick={addCert} className="auth-btn auth-btn--secondary" style={{ width: 'auto', padding: '8px 16px', marginBottom: '24px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span>+</span> {t('profile.add_certification')}
            </button>

            {certifications.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px', background: 'var(--c-bg)', borderRadius: '8px', color: 'var(--c-text-secondary)' }}>{t('profile.empty_certifications')}</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
                {certifications.map((cert, idx) => (
                  <div key={idx} style={{ padding: '24px', border: '1px solid var(--c-border)', borderRadius: '12px', background: '#f8fafc', position: 'relative' }}>
                    <button onClick={() => removeCert(idx)} style={{ position: 'absolute', top: '16px', right: '16px', background: '#fef2f2', color: '#dc2626', border: 'none', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
                    
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '16px' }}>
                      <div>
                        <label className="profile-label">{t('profile.certification_name')}</label>
                        <input type="text" className="profile-input" value={cert.name} onChange={e => updateCert(idx, 'name', e.target.value)} placeholder={t('profile.certification_placeholder')} />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                        <div>
                          <label className="profile-label">{t('profile.issuing_organization')}</label>
                          <input type="text" className="profile-input" value={cert.issuer} onChange={e => updateCert(idx, 'issuer', e.target.value)} placeholder={t('profile.issuer_placeholder')} />
                        </div>
                        <div>
                          <label className="profile-label">{t('profile.year_obtained')}</label>
                          <input type="number" className="profile-input" min="1900" max={CURRENT_YEAR} step="1" value={cert.year || ''} onChange={e => updateCert(idx, 'year', e.target.value)} placeholder="2023" />
                        </div>
                      </div>
                      <div>
                        <label className="profile-label">{t('profile.certificate_link')} <span className="profile-optional-label">{t('profile.optional')}</span></label>
                        <input type="url" className="profile-input" value={cert.certificate_url || ''} onChange={e => updateCert(idx, 'certificate_url', e.target.value)} placeholder="https://..." />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECTION: Projects */}
        {activeSection === 'projects' && (
          <div id="projects">
            <button onClick={addProject} className="auth-btn auth-btn--secondary" style={{ width: 'auto', padding: '8px 16px', marginBottom: '24px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span>+</span> {t('profile.add_project')}
            </button>

            {projects.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px', background: 'var(--c-bg)', borderRadius: '8px', color: 'var(--c-text-secondary)' }}>
                {t('profile.empty_projects')}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
                {projects.map((proj, idx) => (
                  <div key={idx} style={{ padding: '24px', border: '1px solid var(--c-border)', borderRadius: '12px', background: '#f8fafc', position: 'relative' }}>
                    <button onClick={() => removeProject(idx)} style={{ position: 'absolute', top: '16px', right: '16px', background: '#fef2f2', color: '#dc2626', border: 'none', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                      <div>
                        <label className="profile-label">{t('profile.project_title')}</label>
                        <input type="text" className="profile-input" value={proj.title} onChange={e => updateProject(idx, 'title', e.target.value)} placeholder={t('profile.project_title_placeholder')} />
                      </div>
                      <div>
                        <label className="profile-label">{t('profile.project_link')}</label>
                        <input type="url" className="profile-input" value={proj.link} onChange={e => updateProject(idx, 'link', e.target.value)} placeholder="https://github.com/user/repo" />
                      </div>
                    </div>
                    <div style={{ marginBottom: '16px' }}>
                      <label className="profile-label">{t('profile.technologies')}</label>
                      <input type="text" className="profile-input" value={proj.technologies} onChange={e => updateProject(idx, 'technologies', e.target.value)} placeholder={t('profile.technologies_placeholder')} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '12px' }}>
                      <div>
                        <label className="profile-label">{t('profile.project_start')} <span className="profile-optional-label">{t('profile.optional')}</span></label>
                        <input type="month" className="profile-input" min="1900-01" max={`${CURRENT_YEAR + 10}-12`} value={proj.start_date || ''} onChange={e => updateProject(idx, 'start_date', e.target.value)} />
                      </div>
                      <div>
                        <label className="profile-label">{t('profile.project_end')} <span className="profile-optional-label">{t('profile.optional')}</span></label>
                        <input type="month" className="profile-input" min={proj.start_date || '1900-01'} max={`${CURRENT_YEAR + 10}-12`} value={proj.end_date || ''} disabled={proj.is_ongoing} onChange={e => updateProject(idx, 'end_date', e.target.value)} />
                      </div>
                      <label className="profile-current-toggle" style={{ gridColumn: '1 / -1' }}>
                        <input
                          type="checkbox"
                          checked={Boolean(proj.is_ongoing)}
                          onChange={e => {
                            updateProject(idx, 'is_ongoing', e.target.checked)
                            if (e.target.checked) updateProject(idx, 'end_date', '')
                          }}
                        />
                        <span>{t('profile.project_ongoing')}</span>
                      </label>
                    </div>
                    <div>
                      <label className="profile-label">{t('profile.short_description')}</label>
                      <textarea className="profile-input" rows={3} value={proj.description} onChange={e => updateProject(idx, 'description', e.target.value)} placeholder={t('profile.project_description_placeholder')} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECTION: Skills & Languages */}
        {activeSection === 'skills' && (
          <div id="skills" style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>
            <div>
              <h3 style={{ margin: '0 0 16px', fontSize: '18px' }}>{t('profile.skills_tags')}</h3>
              <p style={{ fontSize: '14px', color: 'var(--c-text-secondary)', marginBottom: '16px' }}>{t('profile.skills_hint')}</p>
              <input type="text" className="profile-input" value={skillsStr} onChange={e => setSkillsStr(e.target.value)} placeholder={t('profile.skills_placeholder')} />
              
              {/* Tag preview */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px' }}>
                {skillsStr.split(',').map(s => s.trim()).filter(Boolean).map((skill, i) => (
                  <span key={i} style={{ padding: '6px 12px', background: '#e2e8f0', borderRadius: '16px', fontSize: '13px', fontWeight: 500, color: '#334155' }}>
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ margin: 0, fontSize: '18px' }}>{t('profile.languages')}</h3>
                <button onClick={addLang} className="auth-btn auth-btn--secondary" style={{ width: 'auto', padding: '6px 12px', fontSize: '13px' }}>+ {t('profile.add')}</button>
              </div>
              
              {languages.length === 0 ? (
                <div style={{ padding: '20px', background: 'var(--c-bg)', borderRadius: '8px', color: 'var(--c-text-secondary)', fontSize: '14px' }}>{t('profile.empty_languages')}</div>
              ) : (
                <div className="profile-languages-grid">
                  {languages.map((lang, idx) => (
                    <div key={idx} className="profile-language-card">
                      <div>
                        <label className="profile-label">{t('profile.language')}</label>
                        <input type="text" className="profile-input" value={lang.language || ''} onChange={e => updateLang(idx, 'language', e.target.value)} placeholder={t('profile.language_placeholder')} />
                      </div>
                      <div>
                        <label className="profile-label">{t('profile.language_level')}</label>
                        <select className="profile-input" value={normalizeLanguageLevel(lang.level)} onChange={e => updateLang(idx, 'level', e.target.value)}>
                          {LANGUAGE_LEVELS.map(level => <option key={level} value={level}>{level === 'Nativ' ? t('profile.native') : level}</option>)}
                        </select>
                      </div>
                      <div className="profile-language-card__certificate">
                        <label className="profile-label">{t('profile.certificate_link')} <span className="profile-optional-label">{t('profile.optional')}</span></label>
                        <input type="url" className="profile-input" value={lang.certificate_url || ''} onChange={e => updateLang(idx, 'certificate_url', e.target.value)} placeholder="https://..." />
                      </div>
                      <button onClick={() => removeLang(idx)} className="profile-language-card__remove" aria-label={t('profile.remove_language')}>{t('profile.delete')}</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SECTION: PDF */}
        {activeSection === 'pdf' && (
          <div id="pdf">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '600px' }}>
              {profile.cv_url ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '24px', background: '#ecfdf5', borderRadius: '12px', border: '1px solid #10b981' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#10b981', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <path d="M14 2v6h6M8 13h8M8 17h8" />
                    </svg>
                  </div>
                  <div style={{ flex: 1 }}>
                    <h3 style={{ margin: '0 0 4px', fontSize: '16px', color: '#065f46' }}>{t('profile.cv_uploaded')}</h3>
                    <p style={{ margin: 0, fontSize: '13px', color: '#047857' }}>{t('profile.cv_apply_hint')}</p>
                  </div>
                  <button 
                    onClick={async () => {
                      const { data } = await supabase.storage.from('cvs').createSignedUrl(profile.cv_url, 60);
                      if (data?.signedUrl) window.open(data.signedUrl, '_blank');
                    }}
                    className="auth-btn auth-btn--secondary" style={{ width: 'auto', padding: '8px 16px', borderColor: '#10b981', color: '#065f46' }}
                  >
                    {t('profile.view')}
                  </button>
                </div>
              ) : (
                <div style={{ padding: '40px', background: 'var(--c-bg)', borderRadius: '12px', border: '2px dashed var(--c-border)', textAlign: 'center' }}>
                  <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="var(--c-text-muted)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ marginBottom: '16px' }}>
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <path d="M14 2v6h6M8 13h8M8 17h8" />
                  </svg>
                  <h3 style={{ margin: '0 0 8px' }}>{t('profile.no_cv')}</h3>
                  <p style={{ color: 'var(--c-text-secondary)', fontSize: '14px', marginBottom: '24px' }}>{t('profile.no_cv_hint')}</p>
                </div>
              )}

              <input 
                type="file" 
                accept="application/pdf"
                id="cv-upload"
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const file = e.target.files[0];
                  if (!file) return;
                  if (file.type !== 'application/pdf') {
                    setError(t('profile.pdf_only_error'));
                    return;
                  }
                  
                  setMessage(t('profile.cv_uploading'));
                  setError('');
                  
                  try {
                    const timestamp = Date.now();
                    const storagePath = `${profile.id}/${timestamp}_cv.pdf`;
                    
                    const { error: uploadError } = await supabase.storage
                      .from('cvs')
                      .upload(storagePath, file);
                      
                    if (uploadError) throw uploadError;
                    
                    const { error: updateError } = await supabase
                      .from('profiles')
                      .update({ cv_url: storagePath })
                      .eq('id', profile.id);
                      
                    if (updateError) throw updateError;
                    
                    setMessage(t('profile.cv_upload_success'));
                  } catch (err) {
                    setError(`${t('profile.cv_upload_error')}: ${err.message}`);
                    setMessage('');
                  }
                }}
              />
              <button onClick={() => document.getElementById('cv-upload').click()} className="auth-btn auth-btn--primary">
                {profile.cv_url ? t('profile.replace_cv') : t('profile.upload_cv')}
              </button>
            </div>
          </div>
        )}

      </main>
    </div>

    {/* ============================================================
        PREVIEW CV MODAL
    ============================================================ */}
    {showPreview && (
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 200, overflowY: 'auto', padding: '40px 20px' }}>
        <div style={{ background: '#fff', maxWidth: '720px', margin: '0 auto', borderRadius: '16px', padding: '48px', position: 'relative', fontFamily: 'Georgia, serif' }} id="cv-preview-content">
          {/* Close + Print buttons */}
          <div style={{ position: 'absolute', top: '16px', right: '16px', display: 'flex', gap: '8px' }}>
            <button
              onClick={() => window.print()}
              style={{ background: 'var(--c-accent)', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, fontSize: '13px' }}
            >
              {t('profile.export_pdf')}
            </button>
            <button
              onClick={() => setShowPreview(false)}
              style={{ background: '#f1f5f9', color: '#475569', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, fontSize: '13px' }}
            >
              × {t('profile.close')}
            </button>
          </div>

          {/* CV Header */}
          <div style={{ borderBottom: '2px solid #0f172a', paddingBottom: '24px', marginBottom: '32px' }}>
            <h1 style={{ margin: '0 0 6px', fontSize: '32px', color: '#0f172a', fontFamily: 'Georgia, serif' }}>
              {firstName} {lastName}
            </h1>
            {aboutMe && <p style={{ margin: '0', fontSize: '15px', color: '#475569', lineHeight: 1.7 }}>{aboutMe}</p>}
          </div>

          {/* Skills */}
          {skillsStr.trim() && (
            <div style={{ marginBottom: '28px' }}>
              <h2 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b', margin: '0 0 12px', fontFamily: 'Arial, sans-serif' }}>{t('profile.skills')}</h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {skillsStr.split(',').map(s => s.trim()).filter(Boolean).map((s, i) => (
                  <span key={i} style={{ padding: '4px 12px', background: '#f1f5f9', borderRadius: '4px', fontSize: '13px', fontFamily: 'Arial, sans-serif' }}>{s}</span>
                ))}
              </div>
            </div>
          )}

          {/* Experience */}
          {workExperience.length > 0 && (
            <div style={{ marginBottom: '28px' }}>
              <h2 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b', margin: '0 0 16px', fontFamily: 'Arial, sans-serif' }}>{t('profile.nav.experience')}</h2>
              {workExperience.map((w, i) => (
                <div key={i} style={{ marginBottom: '20px', paddingLeft: '16px', borderLeft: '3px solid #e2e8f0' }}>
                  <div style={{ fontWeight: 700, fontSize: '16px', color: '#0f172a' }}>{w.role}</div>
                  <div style={{ fontSize: '14px', color: '#475569', margin: '2px 0 6px', fontFamily: 'Arial, sans-serif' }}>{w.company} &bull; {formatProfileMonth(w.start_date) || '?'} &mdash; {(w.is_current === true || (w.is_current === undefined && !w.end_date)) ? t('profile.present') : formatProfileMonth(w.end_date) || '?'}</div>
                  {w.description && <p style={{ margin: 0, fontSize: '14px', color: '#64748b', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{w.description}</p>}
                </div>
              ))}
            </div>
          )}

          {/* Education */}
          {education.length > 0 && (
            <div style={{ marginBottom: '28px' }}>
              <h2 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b', margin: '0 0 16px', fontFamily: 'Arial, sans-serif' }}>{t('profile.nav.education')}</h2>
              {education.map((e, i) => (
                <div key={i} style={{ marginBottom: '16px', paddingLeft: '16px', borderLeft: '3px solid #e2e8f0' }}>
                  <div style={{ fontWeight: 700, fontSize: '16px', color: '#0f172a' }}>{e.degree}</div>
                  <div style={{ fontSize: '14px', color: '#475569', fontFamily: 'Arial, sans-serif' }}>{e.school} &bull; {e.start_year || '?'} &mdash; {e.end_year || '?'}</div>
                </div>
              ))}
            </div>
          )}

          {/* Projects */}
          {projects.length > 0 && (
            <div style={{ marginBottom: '28px' }}>
              <h2 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b', margin: '0 0 16px', fontFamily: 'Arial, sans-serif' }}>{t('profile.nav.projects')}</h2>
              {projects.map((p, i) => (
                <div key={i} style={{ marginBottom: '16px', paddingLeft: '16px', borderLeft: '3px solid #e2e8f0' }}>
                  <div style={{ fontWeight: 700, fontSize: '16px', color: '#0f172a' }}>{p.title}</div>
                  {(p.start_date || p.end_date || p.is_ongoing) && <div style={{ fontSize: '13px', color: '#64748b', fontFamily: 'Arial, sans-serif', margin: '2px 0' }}>{formatProfileMonth(p.start_date) || '?'} &mdash; {p.is_ongoing ? t('profile.ongoing') : formatProfileMonth(p.end_date) || '?'}</div>}
                  {p.technologies && <div style={{ fontSize: '13px', color: '#64748b', fontFamily: 'Arial, sans-serif', margin: '2px 0' }}>{p.technologies}</div>}
                  {p.link && <a href={p.link} style={{ fontSize: '13px', color: '#3b82f6', fontFamily: 'Arial, sans-serif' }}>{p.link}</a>}
                  {p.description && <p style={{ margin: '6px 0 0', fontSize: '14px', color: '#64748b', lineHeight: 1.6 }}>{p.description}</p>}
                </div>
              ))}
            </div>
          )}

          {/* Certifications */}
          {certifications.length > 0 && (
            <div style={{ marginBottom: '28px' }}>
              <h2 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b', margin: '0 0 16px', fontFamily: 'Arial, sans-serif' }}>{t('profile.nav.certifications')}</h2>
              {certifications.map((c, i) => (
                <div key={i} style={{ marginBottom: '10px', fontFamily: 'Arial, sans-serif' }}>
                  <span style={{ fontWeight: 600, fontSize: '15px', color: '#0f172a' }}>{c.name}</span>
                  <span style={{ fontSize: '13px', color: '#475569', marginLeft: '8px' }}>&mdash; {c.issuer}{c.year ? `, ${c.year}` : ''}</span>
                  {c.certificate_url && <a href={c.certificate_url} target="_blank" rel="noopener noreferrer" style={{ display: 'block', fontSize: '13px', color: '#087c59', marginTop: '3px' }}>{t('profile.view_certificate')}</a>}
                </div>
              ))}
            </div>
          )}

          {/* Languages */}
          {languages.length > 0 && (
            <div>
              <h2 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b', margin: '0 0 12px', fontFamily: 'Arial, sans-serif' }}>{t('profile.languages')}</h2>
              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                {languages.map((l, i) => (
                  <span key={i} style={{ fontSize: '14px', fontFamily: 'Arial, sans-serif', color: '#334155' }}>
                    <strong>{l.language}</strong> &mdash; {l.level}
                    {l.certificate_url && <a href={l.certificate_url} target="_blank" rel="noopener noreferrer" style={{ marginLeft: '8px', color: '#087c59' }}>{t('profile.certificate')}</a>}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    )}
    </>
  )
}
