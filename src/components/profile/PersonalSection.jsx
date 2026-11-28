import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BIO_TEMPLATES, capitalizeName, normalizeUrl } from '../../lib/profileHelpers'

function slugifyUsername(value) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
}

export default function PersonalSection({
  profile,
  isCandidate,
  firstName,
  setFirstName,
  lastName,
  setLastName,
  username,
  setUsername,
  city,
  setCity,
  country,
  setCountry,
  phone,
  setPhone,
  availability,
  setAvailability,
  preferredWorkModes,
  setPreferredWorkModes,
  preferredJobTypes,
  setPreferredJobTypes,
  linkedinUrl,
  setLinkedinUrl,
  githubUrl,
  setGithubUrl,
  portfolioUrl,
  setPortfolioUrl,
  aboutMe,
  setAboutMe,
  experienceLevel,
  setExperienceLevel,
  onExperienceLevelChange,
}) {
  const { t } = useTranslation()
  const [linkCopied, setLinkCopied] = useState(false)
  const aboutLength = aboutMe?.trim().length || 0
  const suggestedUsername = slugifyUsername(`${firstName || ''} ${lastName || ''}`)
  const savedUsername = profile?.username || ''
  const isPublicActive = Boolean(savedUsername)
  const publicUrl = isPublicActive ? `${window.location.origin}/p/${savedUsername}` : ''

  const toggleArrayOption = (list, setList, value) => {
    setList(list.includes(value) ? list.filter((item) => item !== value) : [...list, value])
  }

  const handleCopyLink = async () => {
    if (!publicUrl) return
    try {
      await navigator.clipboard.writeText(publicUrl)
      setLinkCopied(true)
      window.setTimeout(() => setLinkCopied(false), 2000)
    } catch {
      setLinkCopied(false)
    }
  }

  return (
    <div className="profile-section" id="personal">
      <div className="profile-sub-section">
        <h3 className="profile-sub-section__title">{t('profile.sections.public_profile', { defaultValue: 'Public profile' })}</h3>
        <div className="profile-public-link">
          <div className="profile-public-link__header">
            <label className="profile-form__label" htmlFor="profile-username" style={{ marginBottom: 0 }}>
              {t('profile.public_link_label')}
            </label>
            <span className={`profile-public-badge ${isPublicActive ? 'profile-public-badge--active' : ''}`}>
              {isPublicActive
                ? t('profile.public_link_active', { defaultValue: 'Profil public activ' })
                : t('profile.public_link_private', { defaultValue: 'Vizibil doar la aplicare' })}
            </span>
          </div>
          <div className="profile-public-link__row">
            <div className="profile-public-link__prefix">zjob.ro/p/</div>
            <input
              id="profile-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
              placeholder={t('profile.username_placeholder')}
              className="profile-form__input profile-public-link__input"
            />
          </div>
          {!username && suggestedUsername && (
            <button
              type="button"
              className="profile-public-link__suggest"
              onClick={() => setUsername(suggestedUsername)}
            >
              {t('profile.suggest_username', { value: suggestedUsername, defaultValue: `Sugerează: ${suggestedUsername}` })}
            </button>
          )}
          <p className="profile-public-link__hint">
            {isPublicActive
              ? t('profile.public_link_active_hint', {
                  defaultValue: 'Your public CV link is active. Anyone with this link can view your digital profile.',
                })
              : t('profile.public_link_hint', {
                  defaultValue:
                    'Fără un link public, profilul tău este vizibil doar angajatorilor la care aplici direct. Setează un username pentru a-ți putea distribui CV-ul digital și a fi găsit și în afara aplicărilor.',
                })}
          </p>
          {savedUsername && (
            <div className="profile-public-link__preview">
              <button type="button" className="profile-public-link__action-btn" onClick={handleCopyLink}>
                {linkCopied
                  ? t('profile.link_copied', { defaultValue: 'Link copiat' })
                  : t('profile.copy_link', { defaultValue: 'Copiază linkul' })}
              </button>
              <a
                href={`/p/${savedUsername}`}
                target="_blank"
                rel="noopener noreferrer"
                className="profile-public-link__action-btn"
              >
                {t('profile.view_public_profile')} <span aria-hidden="true">↗</span>
              </a>
            </div>
          )}
        </div>
      </div>

      <div className="profile-sub-section">
        <h3 className="profile-sub-section__title">{t('profile.sections.basic_details', { defaultValue: 'Basic details' })}</h3>

      <div className="profile-form__grid">
        <div className="profile-form__group">
          <label className="profile-form__label" htmlFor="profile-first-name">{t('profile.first_name')}</label>
          <input
            id="profile-first-name"
            type="text"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            onBlur={(e) => setFirstName(capitalizeName(e.target.value))}
            className="profile-form__input"
          />
        </div>
        <div className="profile-form__group">
          <label className="profile-form__label" htmlFor="profile-last-name">{t('profile.last_name')}</label>
          <input
            id="profile-last-name"
            type="text"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            onBlur={(e) => setLastName(capitalizeName(e.target.value))}
            className="profile-form__input"
          />
        </div>
      </div>

      {isCandidate && (
        <>
          <div className="profile-form__grid">
            <div className="profile-form__group">
              <label className="profile-label" htmlFor="profile-city">
                {t('profile.city', { defaultValue: 'Oraș' })}
              </label>
              <input
                id="profile-city"
                type="text"
                className="profile-input"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={t('profile.city_placeholder', { defaultValue: 'ex. București, Cluj-Napoca' })}
              />
            </div>
            <div className="profile-form__group">
              <label className="profile-label" htmlFor="profile-country">
                {t('profile.country', { defaultValue: 'Țară' })}
              </label>
              <input
                id="profile-country"
                type="text"
                className="profile-input"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="România"
              />
            </div>
          </div>

            <div className="profile-form__group">
              <label className="profile-label" htmlFor="profile-phone">
                {t('profile.phone', { defaultValue: 'Telefon' })}{' '}
                <span className="profile-optional-label">{t('profile.optional')}</span>
              </label>
              <input
                id="profile-phone"
                type="tel"
                className="profile-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+40 7XX XXX XXX"
              />
              <p className="profile-field-hint">
                {t('profile.phone_privacy_hint', {
                  defaultValue: 'Vizibil angajatorilor doar după ce aplici la un anunț al lor.',
                })}
              </p>
            </div>
          </>
          )}
        </div>

      {isCandidate && (
        <>
          <div className="profile-sub-section">
            <h3 className="profile-sub-section__title">{t('profile.sections.work_preferences', { defaultValue: 'Work preferences' })}</h3>
            <div className="profile-form__grid">
              <div className="profile-form__group">
                <label className="profile-label" htmlFor="profile-availability">
                  {t('profile.availability', { defaultValue: 'Disponibilitate' })}
                </label>
                <select
                  id="profile-availability"
                  className="profile-input"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                >
                  <option value="imediat">{t('profile.avail_immediate', { defaultValue: 'Disponibil imediat' })}</option>
                  <option value="2_saptamani">{t('profile.avail_2_weeks', { defaultValue: 'Preaviz 2 săptămâni' })}</option>
                  <option value="30_zile">{t('profile.avail_30_days', { defaultValue: 'Preaviz 30 zile' })}</option>
                  <option value="explorez">{t('profile.avail_exploring', { defaultValue: 'Deschis la oferte / Explorez' })}</option>
                </select>
              </div>

              <div className="profile-form__group">
                <label className="profile-label" htmlFor="profile-experience-level">{t('profile.experience_level')}</label>
                <select
                  id="profile-experience-level"
                  className="profile-input"
                  value={experienceLevel}
                  onChange={(e) => onExperienceLevelChange(e.target.value)}
                >
                  <option value="fara experienta">{t('profile.level_no_experience')}</option>
                  <option value="entry">{t('profile.level_entry')}</option>
                  <option value="mid">{t('profile.level_mid')}</option>
                  <option value="senior">{t('profile.level_senior')}</option>
                  <option value="executiv">{t('profile.level_executive')}</option>
                </select>
              </div>
              </div>
          </div>

          <div className="profile-sub-section">
            <h3 className="profile-sub-section__title">{t('profile.sections.summary', { defaultValue: 'Professional summary' })}</h3>
            <div className="profile-form__group">
            <span className="profile-label">
              {t('profile.preferred_work_mode', { defaultValue: 'Mod de lucru preferat' })}
            </span>
            <div className="profile-pill-group">
              {[
                { value: 'remote', label: t('jobBoard.remote', { defaultValue: 'Remote' }) },
                { value: 'hybrid', label: t('jobBoard.hybrid', { defaultValue: 'Hybrid' }) },
                { value: 'on-site', label: t('jobBoard.on_site', { defaultValue: 'La birou' }) },
              ].map((opt) => {
                const active = preferredWorkModes.includes(opt.value)
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`profile-choice-pill ${active ? 'profile-choice-pill--active' : ''}`}
                    onClick={() => toggleArrayOption(preferredWorkModes, setPreferredWorkModes, opt.value)}
                    aria-pressed={active}
                  >
                    {active ? '✓ ' : '+ '}
                    {opt.label}
                  </button>
                )
              })}
            </div>
            </div>
          </div>

          <div className="profile-sub-section">
            <h3 className="profile-sub-section__title">{t('profile.sections.summary', { defaultValue: 'Professional summary' })}</h3>
            <div className="profile-form__group">
            <span className="profile-label">
              {t('profile.preferred_job_type', { defaultValue: 'Tip de colaborare dorit' })}
            </span>
            <div className="profile-pill-group">
              {[
                { value: 'full-time', label: 'Full-time' },
                { value: 'part-time', label: 'Part-time' },
                { value: 'contract', label: 'Contract / B2B' },
                { value: 'internship', label: 'Internship' },
              ].map((opt) => {
                const active = preferredJobTypes.includes(opt.value)
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`profile-choice-pill ${active ? 'profile-choice-pill--active' : ''}`}
                    onClick={() => toggleArrayOption(preferredJobTypes, setPreferredJobTypes, opt.value)}
                    aria-pressed={active}
                  >
                    {active ? '✓ ' : '+ '}
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          </div>

          <div className="profile-sub-section">
            <h3 className="profile-sub-section__title">{t('profile.sections.online_links', { defaultValue: 'Online links' })}</h3>
            <div className="profile-form__grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', alignItems: 'end' }}>
            <div className="profile-form__group">
              <label className="profile-label" htmlFor="profile-linkedin">
                LinkedIn <span className="profile-optional-label">{t('profile.optional')}</span>
              </label>
              <input
                id="profile-linkedin"
                type="url"
                className="profile-input"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                onBlur={(e) => setLinkedinUrl(normalizeUrl(e.target.value))}
                placeholder="https://linkedin.com/in/..."
              />
            </div>
            <div className="profile-form__group">
              <label className="profile-label" htmlFor="profile-github">
                GitHub <span className="profile-optional-label">{t('profile.optional')}</span>
              </label>
              <input
                id="profile-github"
                type="url"
                className="profile-input"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                onBlur={(e) => setGithubUrl(normalizeUrl(e.target.value))}
                placeholder="https://github.com/..."
              />
            </div>
            <div className="profile-form__group">
              <label className="profile-label" htmlFor="profile-portfolio">
                {t('profile.portfolio', { defaultValue: 'Portofoliu / Website' })}{' '}
                <span className="profile-optional-label">{t('profile.optional')}</span>
              </label>
              <input
                id="profile-portfolio"
                type="url"
                className="profile-input"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                onBlur={(e) => setPortfolioUrl(normalizeUrl(e.target.value))}
                placeholder="https://..."
              />
            </div>
            </div>
          </div>

          <div className="profile-sub-section">
            <h3 className="profile-sub-section__title">{t('profile.sections.summary', { defaultValue: 'Professional summary' })}</h3>
            <div className="profile-form__group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
              <label className="profile-label" htmlFor="profile-about" style={{ marginBottom: 0 }}>
                {t('profile.professional_summary')}
              </label>
              <span className={`profile-char-counter ${aboutLength >= 20 ? 'profile-char-counter--valid' : ''}`}>
                {aboutLength >= 20
                  ? t('profile.char_count_ready', { count: aboutLength, defaultValue: `${aboutLength} caractere (eligibil pentru aplicare)` })
                  : t('profile.char_count_min', { count: aboutLength, defaultValue: `${aboutLength} / 20 caractere minime` })}
              </span>
            </div>

            <textarea
              id="profile-about"
              className="profile-input"
              rows={5}
              value={aboutMe}
              onChange={(e) => setAboutMe(e.target.value)}
              placeholder={t('profile.summary_placeholder')}
            />

            {!aboutMe?.trim() && (
              <div className="profile-bio-templates">
                <span className="profile-field-hint">
                  {t('profile.bio_templates_hint', { defaultValue: 'Pornește de la un șablon:' })}
                </span>
                <div className="profile-pill-group">
                  {BIO_TEMPLATES.map((tmpl) => (
                    <button
                      key={tmpl.id}
                      type="button"
                      className="profile-suggestion-chip"
                      onClick={() => setAboutMe(tmpl.text)}
                    >
                      + {tmpl.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
