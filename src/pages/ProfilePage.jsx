import { useState, useEffect, useMemo, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import { isDigitalProfileComplete } from '../lib/profileValidation'
import {
  CURRENT_YEAR,
  calculateProfileCompleteness,
  capitalizeName,
  isValidMonth,
  isValidOptionalUrl,
  isValidYear,
  normalizeLanguageLevel,
  normalizeUrl,
} from '../lib/profileHelpers'
import PersonalSection from '../components/profile/PersonalSection'
import ExperienceSection from '../components/profile/ExperienceSection'
import EducationSection from '../components/profile/EducationSection'
import CertificationsSection from '../components/profile/CertificationsSection'
import ProjectsSection from '../components/profile/ProjectsSection'
import SkillsSection from '../components/profile/SkillsSection'
import CvPreviewModal from '../components/profile/CvPreviewModal'
import EmployerProfileView from '../components/profile/EmployerProfileView'

export default function ProfilePage() {
  const { profile, signOut, refreshProfile } = useAuth()
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const language = i18n.resolvedLanguage?.split('-')[0] || 'ro'
  const profileNotice = location.state?.notice || ''

  const [activeSection, setActiveSection] = useState('personal')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [saveMeta, setSaveMeta] = useState(null)
  const [error, setError] = useState('')
  const [activeFromHash, setActiveFromHash] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const [lastDeleted, setLastDeleted] = useState(null)
  const undoTimerRef = useRef(null)
  const initialSnapshotRef = useRef('')

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [username, setUsername] = useState('')
  const [city, setCity] = useState('')
  const [country, setCountry] = useState('')
  const [phone, setPhone] = useState('')
  const [availability, setAvailability] = useState('imediat')
  const [preferredWorkModes, setPreferredWorkModes] = useState([])
  const [preferredJobTypes, setPreferredJobTypes] = useState([])
  const [linkedinUrl, setLinkedinUrl] = useState('')
  const [githubUrl, setGithubUrl] = useState('')
  const [portfolioUrl, setPortfolioUrl] = useState('')
  const [aboutMe, setAboutMe] = useState('')
  const [experienceLevel, setExperienceLevel] = useState('entry')

  const [skills, setSkills] = useState([])
  const [workExperience, setWorkExperience] = useState([])
  const [noExperience, setNoExperience] = useState(false)
  const [education, setEducation] = useState([])
  const [languages, setLanguages] = useState([])
  const [certifications, setCertifications] = useState([])
  const [projects, setProjects] = useState([])

  useEffect(() => {
    if (profile) {
      const nextNoExp =
        profile.experience_level === 'fara experienta' &&
        (!profile.work_experience || profile.work_experience.length === 0)
      const nextLangs = (profile.languages || []).map((lang) => ({
        ...lang,
        level: normalizeLanguageLevel(lang.level),
      }))

      setFirstName(profile.first_name || '')
      setLastName(profile.last_name || '')
      setUsername(profile.username || '')
      setCity(profile.city || '')
      setCountry(profile.country || '')
      setPhone(profile.phone || '')
      setAvailability(profile.availability || 'imediat')
      setPreferredWorkModes(profile.preferred_work_modes || [])
      setPreferredJobTypes(profile.preferred_job_types || [])
      setLinkedinUrl(profile.linkedin_url || '')
      setGithubUrl(profile.github_url || '')
      setPortfolioUrl(profile.portfolio_url || '')
      setAboutMe(profile.about_me || '')
      setExperienceLevel(profile.experience_level || 'entry')
      setSkills(profile.skills || [])
      setWorkExperience(profile.work_experience || [])
      setNoExperience(nextNoExp)
      setEducation(profile.education || [])
      setLanguages(nextLangs)
      setCertifications(profile.certifications || [])
      setProjects(profile.projects || [])

      initialSnapshotRef.current = JSON.stringify({
        firstName: profile.first_name || '',
        lastName: profile.last_name || '',
        username: profile.username || '',
        city: profile.city || '',
        country: profile.country || '',
        phone: profile.phone || '',
        availability: profile.availability || 'imediat',
        preferredWorkModes: profile.preferred_work_modes || [],
        preferredJobTypes: profile.preferred_job_types || [],
        linkedinUrl: profile.linkedin_url || '',
        githubUrl: profile.github_url || '',
        portfolioUrl: profile.portfolio_url || '',
        aboutMe: profile.about_me || '',
        experienceLevel: profile.experience_level || 'entry',
        skills: profile.skills || [],
        workExperience: profile.work_experience || [],
        noExperience: nextNoExp,
        education: profile.education || [],
        languages: nextLangs,
        certifications: profile.certifications || [],
        projects: profile.projects || [],
      })
    }

    const hash = window.location.hash.replace('#', '')
    const validSections = ['personal', 'experience', 'education', 'certifications', 'projects', 'skills']
    if (hash && validSections.includes(hash) && !activeFromHash) {
      setActiveFromHash(hash)
      setActiveSection(hash)
    }
  }, [profile, activeFromHash])

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        firstName,
        lastName,
        username,
        city,
        country,
        phone,
        availability,
        preferredWorkModes,
        preferredJobTypes,
        linkedinUrl,
        githubUrl,
        portfolioUrl,
        aboutMe,
        experienceLevel,
        skills,
        workExperience,
        noExperience,
        education,
        languages,
        certifications,
        projects,
      }),
    [
      firstName, lastName, username, city, country, phone, availability,
      preferredWorkModes, preferredJobTypes, linkedinUrl, githubUrl, portfolioUrl,
      aboutMe, experienceLevel, skills, workExperience, noExperience,
      education, languages, certifications, projects,
    ]
  )

  const isDirty = Boolean(initialSnapshotRef.current) && currentSnapshot !== initialSnapshotRef.current

  useEffect(() => {
    if (!isDirty) return undefined
    const handleBeforeUnload = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty])

  useEffect(() => () => window.clearTimeout(undoTimerRef.current), [])

  if (!profile) return <div className="dash-loading">{t('profile.loading')}</div>

  if (profile.role === 'angajator') {
    return <EmployerProfileView />
  }

  const isCandidate = profile.role === 'candidat'

  const { score: cvScore, missingSteps } = isCandidate
    ? calculateProfileCompleteness(
        {
          firstName, lastName, city, availability, aboutMe,
          workExperience, noExperience, education, skills,
          languages, certifications, projects, linkedinUrl, githubUrl, portfolioUrl,
        },
        t
      )
    : { score: null, missingSteps: [] }

  const cvScoreColor = cvScore === 100 ? '#059669' : cvScore >= 50 ? '#d97706' : '#dc2626'
  const cvScoreLabel =
    cvScore === 100
      ? t('profile.score_complete')
      : cvScore >= 80
        ? t('profile.score_almost', { defaultValue: 'Almost there' })
        : cvScore >= 50
          ? t('profile.score_partial')
          : t('profile.score_incomplete')

  const validWorkCount = workExperience.filter((item) => item?.role?.trim() || item?.company?.trim()).length
  const validEducationCount = education.filter((item) => item?.school?.trim() || item?.degree?.trim()).length
  const validCertCount = certifications.filter((item) => item?.name?.trim()).length
  const validProjectCount = projects.filter((item) => item?.title?.trim()).length
  const validLanguageCount = languages.filter((item) => item?.language?.trim()).length

  const navItems = [
    { id: 'personal', label: t('profile.nav.personal'), count: null },
    ...(isCandidate
      ? [
          { id: 'experience', label: t('profile.nav.experience'), count: validWorkCount || null },
          { id: 'education', label: t('profile.nav.education'), count: validEducationCount || null },
          { id: 'certifications', label: t('profile.nav.certifications'), count: validCertCount || null },
          { id: 'projects', label: t('profile.nav.projects'), count: validProjectCount || null },
          { id: 'skills', label: t('profile.nav.skills'), count: skills.length + validLanguageCount || null },
        ]
      : []),
  ]

  const currentNavIndex = navItems.findIndex((item) => item.id === activeSection)
  const prevSection = currentNavIndex > 0 ? navItems[currentNavIndex - 1] : null
  const nextSection = currentNavIndex >= 0 && currentNavIndex < navItems.length - 1 ? navItems[currentNavIndex + 1] : null

  const getInitials = () => `${profile.first_name?.[0] || ''}${profile.last_name?.[0] || ''}`.toUpperCase() || 'U'

  const handleExperienceLevelChange = (nextLevel) => {
    setExperienceLevel(nextLevel)
    if (nextLevel === 'fara experienta' && workExperience.length === 0) {
      setNoExperience(true)
    } else if (nextLevel !== 'fara experienta') {
      setNoExperience(false)
    }
  }

  const handleToggleNoExperience = (checked) => {
    setNoExperience(checked)
    if (checked) {
      setWorkExperience([])
      setExperienceLevel('fara experienta')
    } else if (experienceLevel === 'fara experienta') {
      setExperienceLevel('entry')
    }
  }

  const isEmptyItem = (section, item) => {
    if (!item) return true
    if (section === 'experience') return !(item.role?.trim() || item.company?.trim() || item.description?.trim() || item.start_date || item.end_date)
    if (section === 'education') return !(item.level || item.school?.trim() || item.degree?.trim() || item.start_year || item.end_year)
    if (section === 'certifications') return !(item.name?.trim() || item.issuer?.trim() || item.year || item.certificate_url?.trim())
    if (section === 'projects') return !(item.title?.trim() || item.description?.trim() || item.link?.trim() || item.technologies?.trim())
    if (section === 'languages') return !(item.language?.trim() || item.certificate_url?.trim())
    return false
  }

  const handleDeleteRepeatableItem = (section, item, index, label) => {
    const setters = {
      experience: setWorkExperience,
      education: setEducation,
      certifications: setCertifications,
      projects: setProjects,
      languages: setLanguages,
    }
    setters[section]?.((prev) => prev.filter((_, i) => i !== index))
    setMessage('')

    if (isEmptyItem(section, item)) return

    setLastDeleted({ section, item, index, label })
    window.clearTimeout(undoTimerRef.current)
    undoTimerRef.current = window.setTimeout(() => setLastDeleted(null), 6000)
  }

  const handleUndoDelete = () => {
    if (!lastDeleted) return
    const setters = {
      experience: setWorkExperience,
      education: setEducation,
      certifications: setCertifications,
      projects: setProjects,
      languages: setLanguages,
    }
    setters[lastDeleted.section]?.((prev) => {
      const next = [...prev]
      next.splice(Math.min(lastDeleted.index, next.length), 0, lastDeleted.item)
      return next
    })
    setLastDeleted(null)
  }

  const handleSave = async (nextSectionId = null) => {
    setMessage('')
    setSaveMeta(null)
    setError('')

    const cleanedWork = noExperience
      ? []
      : workExperience.filter((w) => w.role?.trim() || w.company?.trim() || w.description?.trim() || w.start_date || w.end_date)
    const cleanedEducation = education.filter((e) => e.level || e.school?.trim() || e.degree?.trim() || e.start_year || e.end_year)
    const cleanedLanguages = languages.filter((l) => l.language?.trim() || l.certificate_url?.trim())
    const cleanedCertifications = certifications.filter((c) => c.name?.trim() || c.issuer?.trim() || c.year || c.certificate_url?.trim())
    const cleanedProjects = projects.filter((p) => p.title?.trim() || p.description?.trim() || p.link?.trim() || p.technologies?.trim())

    setWorkExperience(cleanedWork)
    setEducation(cleanedEducation)
    setLanguages(cleanedLanguages)
    setCertifications(cleanedCertifications)
    setProjects(cleanedProjects)

    if (!isValidOptionalUrl(linkedinUrl) || !isValidOptionalUrl(githubUrl) || !isValidOptionalUrl(portfolioUrl)) {
      setActiveSection('personal')
      setError(t('profile.validation_social_urls', { defaultValue: 'Verifică linkurile LinkedIn, GitHub sau Portofoliu.' }))
      return
    }

    const invalidEducation = cleanedEducation.some(
      (item) =>
        !isValidYear(item.start_year) ||
        !isValidYear(item.end_year) ||
        (item.start_year && item.end_year && Number(item.end_year) < Number(item.start_year))
    )
    if (invalidEducation) {
      setActiveSection('education')
      setError(t('profile.validation_education_years', { maxYear: CURRENT_YEAR + 10 }))
      return
    }

    const invalidCertification = cleanedCertifications.some(
      (item) => !isValidYear(item.year, CURRENT_YEAR) || !isValidOptionalUrl(item.certificate_url)
    )
    if (invalidCertification) {
      setActiveSection('certifications')
      setError(t('profile.validation_certification', { currentYear: CURRENT_YEAR }))
      return
    }

    const invalidWork = cleanedWork.some((item) => {
      const ongoing = item.is_current === true || (item.is_current === undefined && !item.end_date)
      return (
        !isValidMonth(item.start_date) ||
        (!ongoing && !isValidMonth(item.end_date)) ||
        (!ongoing && item.start_date && item.end_date && item.end_date < item.start_date)
      )
    })
    if (invalidWork) {
      setActiveSection('experience')
      setError(t('profile.validation_experience_dates'))
      return
    }

    const invalidProject = cleanedProjects.some(
      (item) =>
        !isValidMonth(item.start_date) ||
        (!item.is_ongoing && !isValidMonth(item.end_date)) ||
        (!item.is_ongoing && item.start_date && item.end_date && item.end_date < item.start_date)
    )
    if (invalidProject) {
      setActiveSection('projects')
      setError(t('profile.validation_project_dates'))
      return
    }

    const invalidLanguageCertificate = cleanedLanguages.some((item) => !isValidOptionalUrl(item.certificate_url))
    if (invalidLanguageCertificate) {
      setActiveSection('skills')
      setError(t('profile.validation_language_certificate'))
      return
    }

    setSaving(true)

    const normalizedFirstName = capitalizeName(firstName)
    const normalizedLastName = capitalizeName(lastName)
    const normalizedLinkedin = normalizeUrl(linkedinUrl)
    const normalizedGithub = normalizeUrl(githubUrl)
    const normalizedPortfolio = normalizeUrl(portfolioUrl)

    setFirstName(normalizedFirstName)
    setLastName(normalizedLastName)
    setLinkedinUrl(normalizedLinkedin)
    setGithubUrl(normalizedGithub)
    setPortfolioUrl(normalizedPortfolio)

    const updates = {
      first_name: normalizedFirstName,
      last_name: normalizedLastName,
      username: username || null,
      city: city.trim() || null,
      country: country.trim() || null,
      phone: phone.trim() || null,
      availability,
      preferred_work_modes: preferredWorkModes,
      preferred_job_types: preferredJobTypes,
      linkedin_url: normalizedLinkedin || null,
      github_url: normalizedGithub || null,
      portfolio_url: normalizedPortfolio || null,
      about_me: aboutMe,
      skills,
      experience_level: experienceLevel,
      work_experience: cleanedWork,
      education: cleanedEducation,
      languages: cleanedLanguages,
      certifications: cleanedCertifications,
      projects: cleanedProjects,
    }

    const { error: updateError } = await supabase.from('profiles').update(updates).eq('id', profile.id)

    if (updateError) {
      setError(updateError.message)
    } else {
      await refreshProfile?.()
      setMessage(t('profile.save_success'))
      setSaveMeta({ complete: isDigitalProfileComplete({ ...profile, ...updates }), at: Date.now() })
      if (nextSectionId) {
        setActiveSection(nextSectionId)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    }
    setSaving(false)
  }

  const handleSignOut = async () => {
    if (isDirty && !window.confirm(t('profile.unsaved_confirm', { defaultValue: 'Ai modificări nesalvate. Sigur vrei să ieși?' }))) {
      return
    }
    await signOut()
    navigate('/')
  }

  return (
    <>
      <div className="profile-page-layout">
        <aside className="profile-sidebar">
          <div className="profile-sidebar__identity">
            <div className="profile-sidebar__avatar">{getInitials()}</div>
            <h2 className="profile-sidebar__name">{firstName} {lastName}</h2>
            <div className="profile-sidebar__role">
              {profile.role === 'candidat'
                ? t('profile.role_candidate', { defaultValue: 'Candidate' })
                : profile.role === 'angajator'
                  ? t('profile.role_employer', { defaultValue: 'Employer' })
                  : profile.role}
            </div>
          </div>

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

              {missingSteps.length > 0 && (
                <ul className="profile-score-checklist">
                  {missingSteps.slice(0, 3).map((step) => (
                    <li key={step.key}>
                      <button
                        type="button"
                        className="profile-score-checklist__btn"
                        onClick={() => setActiveSection(step.section)}
                      >
                        <span className="profile-score-checklist__pts">+{step.points}%</span>
                        <span>{step.label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <nav className="profile-nav" aria-label={t('profile.nav_label')}>
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`profile-nav__item ${activeSection === item.id ? 'profile-nav__item--active' : ''}`}
                aria-current={activeSection === item.id ? 'page' : undefined}
              >
                <span>{item.label}</span>
                {item.count !== null && <span className="profile-nav__badge">{item.count}</span>}
              </button>
            ))}
          </nav>

          <div className="profile-sidebar__footer">
            <button type="button" onClick={handleSignOut} className="profile-signout">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 17l5-5-5-5M15 12H3" />
                <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
              </svg>
              {t('profile.sign_out')}
            </button>
          </div>
        </aside>

        <main className="profile-content">
          {profileNotice && (
            <div className="auth-alert auth-alert--warn" style={{ marginBottom: '24px' }}>
              <div style={{ fontWeight: 600, marginBottom: '4px' }}>{profileNotice}</div>
              <p style={{ margin: 0, fontSize: '14px' }}>
                {t('profile.complete_profile_criteria', {
                  defaultValue: 'Completează secțiunea „Despre mine” (minim 20 de caractere) sau adaugă cel puțin o abilitate ori o experiență profesională.',
                })}
              </p>
            </div>
          )}

          {lastDeleted && (
            <div className="profile-undo-banner" role="status">
              <span>
                {t('profile.item_deleted', { label: lastDeleted.label, defaultValue: `„${lastDeleted.label}” a fost șters.` })}
              </span>
              <button type="button" className="profile-undo-banner__btn" onClick={handleUndoDelete}>
                {t('profile.undo', { defaultValue: 'Anulează' })}
              </button>
              <button
                type="button"
                className="profile-undo-banner__close"
                onClick={() => setLastDeleted(null)}
                aria-label={t('profile.close', { defaultValue: 'Închide' })}
              >
                ×
              </button>
            </div>
          )}

          {message && (
            <div className="auth-alert auth-alert--success" style={{ marginBottom: '24px' }}>
              <div>{message}</div>
              {saveMeta?.complete && (
                <Link to="/job-board" style={{ display: 'inline-block', marginTop: '8px', fontWeight: 600, color: 'inherit' }}>
                  {t('profile.back_to_jobs', { defaultValue: 'Înapoi la joburi →' })}
                </Link>
              )}
            </div>
          )}

          {error && <div className="auth-alert auth-alert--error" style={{ marginBottom: '24px' }}>{error}</div>}

          <div className="profile-content__header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <h1 className="profile-content__title">{navItems.find((i) => i.id === activeSection)?.label}</h1>
              {isDirty && (
                <span className="profile-unsaved-badge">
                  {t('profile.unsaved_changes', { defaultValue: 'Modificări nesalvate' })}
                </span>
              )}
            </div>

            <div className="profile-content__actions">
              {isCandidate && (
                <button
                  type="button"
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
              <button
                type="button"
                onClick={() => handleSave()}
                className="auth-btn auth-btn--primary"
                style={{ width: 'auto', padding: '10px 24px' }}
                disabled={saving || !isDirty}
              >
                {saving ? t('profile.saving') : t('profile.save_profile')}
              </button>
            </div>
          </div>

          {activeSection === 'personal' && (
            <PersonalSection
              profile={profile}
              isCandidate={isCandidate}
              firstName={firstName}
              setFirstName={setFirstName}
              lastName={lastName}
              setLastName={setLastName}
              username={username}
              setUsername={setUsername}
              city={city}
              setCity={setCity}
              country={country}
              setCountry={setCountry}
              phone={phone}
              setPhone={setPhone}
              availability={availability}
              setAvailability={setAvailability}
              preferredWorkModes={preferredWorkModes}
              setPreferredWorkModes={setPreferredWorkModes}
              preferredJobTypes={preferredJobTypes}
              setPreferredJobTypes={setPreferredJobTypes}
              linkedinUrl={linkedinUrl}
              setLinkedinUrl={setLinkedinUrl}
              githubUrl={githubUrl}
              setGithubUrl={setGithubUrl}
              portfolioUrl={portfolioUrl}
              setPortfolioUrl={setPortfolioUrl}
              aboutMe={aboutMe}
              setAboutMe={setAboutMe}
              experienceLevel={experienceLevel}
              onExperienceLevelChange={handleExperienceLevelChange}
            />
          )}

          {activeSection === 'experience' && (
            <ExperienceSection
              workExperience={workExperience}
              setWorkExperience={setWorkExperience}
              noExperience={noExperience}
              onToggleNoExperience={handleToggleNoExperience}
              onDeleteItem={handleDeleteRepeatableItem}
              language={language}
            />
          )}

          {activeSection === 'education' && (
            <EducationSection
              education={education}
              setEducation={setEducation}
              onDeleteItem={handleDeleteRepeatableItem}
            />
          )}

          {activeSection === 'certifications' && (
            <CertificationsSection
              certifications={certifications}
              setCertifications={setCertifications}
              onDeleteItem={handleDeleteRepeatableItem}
            />
          )}

          {activeSection === 'projects' && (
            <ProjectsSection
              projects={projects}
              setProjects={setProjects}
              onDeleteItem={handleDeleteRepeatableItem}
              language={language}
            />
          )}

          {activeSection === 'skills' && (
            <SkillsSection
              skills={skills}
              setSkills={setSkills}
              languages={languages}
              setLanguages={setLanguages}
              onDeleteItem={handleDeleteRepeatableItem}
            />
          )}

          <div className="profile-section-footer">
            <div>
              {prevSection && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveSection(prevSection.id)
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  className="auth-btn auth-btn--secondary"
                  style={{ width: 'auto', padding: '10px 20px' }}
                >
                  {t('profile.previous_step', {
                    section: prevSection.label,
                    defaultValue: `← Previous: ${prevSection.label}`,
                  })}
                </button>
              )}
            </div>

            {nextSection ? (
              <button
                type="button"
                onClick={() => handleSave(nextSection.id)}
                className="auth-btn auth-btn--primary"
                style={{ width: 'auto', padding: '10px 24px' }}
                disabled={saving}
              >
                {t('profile.save_and_continue', {
                  section: nextSection.label,
                  defaultValue: `Salvează și continuă: ${nextSection.label} →`,
                })}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSave()}
                className="auth-btn auth-btn--primary"
                style={{ width: 'auto', padding: '10px 24px' }}
                disabled={saving || !isDirty}
              >
                {saving ? t('profile.saving') : t('profile.save_profile')}
              </button>
            )}
          </div>
        </main>
      </div>

      <CvPreviewModal
        open={showPreview}
        onClose={() => setShowPreview(false)}
        firstName={firstName}
        lastName={lastName}
        city={city}
        country={country}
        phone={phone}
        availability={availability}
        linkedinUrl={linkedinUrl}
        githubUrl={githubUrl}
        portfolioUrl={portfolioUrl}
        aboutMe={aboutMe}
        skills={skills}
        workExperience={workExperience}
        education={education}
        projects={projects}
        certifications={certifications}
        languages={languages}
        language={language}
      />
    </>
  )
}
