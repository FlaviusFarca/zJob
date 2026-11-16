import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { supabase } from '../lib/supabaseClient'
import { calculateProfileScore } from '../lib/profileHelpers'

export default function ApplyJobModal({ job, profile, onClose, onSuccess }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage?.split('-')[0] || 'ro'

  const [message, setMessage] = useState('')
  const [selectedTemplate, setSelectedTemplate] = useState('custom')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const maxChars = 1000
  const companyName = job?.companies?.name || job?.company_name || ''
  const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ')
  const score = useMemo(() => (profile ? calculateProfileScore(profile) : 0), [profile])

  const matchedSkills = useMemo(() => {
    const candidateSkills = Array.isArray(profile?.skills) ? profile.skills : []
    if (!candidateSkills.length || !job) return []

    const jobText = [
      job.title,
      job.requirements,
      job.description,
      ...(Array.isArray(job.skills) ? job.skills : []),
      ...(Array.isArray(job.tags) ? job.tags : []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()

    return candidateSkills
      .filter((skill) => skill && jobText.includes(String(skill).toLowerCase()))
      .slice(0, 5)
  }, [profile?.skills, job])

  const templates = useMemo(() => {
    const role = job?.title || (lang === 'en' ? 'this role' : 'acest rol')
    const comp = companyName || (lang === 'en' ? 'your team' : 'echipa voastră')

    if (lang === 'en') {
      return [
        { id: 'custom', label: 'Custom message', text: '' },
        {
          id: 'intro',
          label: 'Short intro',
          text: `Hello,\n\nI would like to apply for the ${role} position at ${comp}. My background and hands-on experience align well with what you are looking for, and I would welcome the chance to discuss how I can contribute to your team.\n\nBest regards,\n${fullName}`,
        },
        {
          id: 'skills',
          label: 'Highlight skills',
          text: `Hello,\n\nI am excited to apply for the ${role} role at ${comp}.${
            matchedSkills.length > 0
              ? ` I have practical experience with ${matchedSkills.join(', ')}, which directly matches your requirements.`
              : ''
          } You can review my full project and work history in my attached digital profile.\n\nBest regards,\n${fullName}`,
        },
      ]
    }

    return [
      { id: 'custom', label: 'Mesaj propriu', text: '' },
      {
        id: 'intro',
        label: 'Introducere scurtă',
        text: `Bună ziua,\n\nDoresc să aplic pentru poziția de ${role} în cadrul ${comp}. Experiența mea practică se aliniază cu cerințele rolului și m-ar bucura să discutăm despre cum pot contribui în echipa voastră.\n\nMulțumesc,\n${fullName}`,
      },
      {
        id: 'skills',
        label: 'Evidențiază competențele',
        text: `Bună ziua,\n\nAplic cu interes pentru rolul de ${role} la ${comp}.${
          matchedSkills.length > 0
            ? ` Am experiență practică cu ${matchedSkills.join(', ')}, tehnologii menționate în cerințele anunțului.`
            : ''
        } Detaliile complete despre proiectele și experiența mea sunt disponibile în profilul meu digital.\n\nCu stimă,\n${fullName}`,
      },
    ]
  }, [lang, job?.title, companyName, fullName, matchedSkills])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, submitting])

  const handleSelectTemplate = (tpl) => {
    setSelectedTemplate(tpl.id)
    setMessage(tpl.text)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!profile?.id || !job?.id || submitting) return

    setSubmitting(true)
    setError(null)

    const { data, error: insertError } = await supabase
      .from('applications')
      .insert({
        job_id: job.id,
        candidate_id: profile.id,
        cover_letter: message.trim() || null,
        cv_type: 'digital',
        status: 'noua',
      })
      .select()
      .single()

    setSubmitting(false)

    if (insertError) {
      if (insertError.code === '23505') {
        setError(
          t('applyModal.already_applied', {
            defaultValue: 'Ai aplicat deja la acest job.',
          })
        )
      } else {
        setError(insertError.message)
      }
      return
    }

    onSuccess?.(data)
    onClose()
  }

  return (
    <div
      className="apply-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apply-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose()
      }}
    >
      <div className="apply-modal">
        <div className="apply-modal__header">
          <div>
            <h2 id="apply-modal-title" className="apply-modal__title">
              {t('applyModal.title', {
                role: job?.title,
                defaultValue: `Apply for ${job?.title || ''}`,
              })}
            </h2>
            {companyName && <p className="apply-modal__company">{companyName}</p>}
          </div>

          <button
            type="button"
            className="apply-modal__close"
            onClick={onClose}
            disabled={submitting}
            aria-label={t('common.close', { defaultValue: 'Close' })}
          >
            ×
          </button>
        </div>

        <div className="apply-profile-card">
          <div className="apply-profile-card__top">
            <div className="apply-profile-card__identity">
              <span className="apply-profile-card__badge-icon" aria-hidden="true">✓</span>
              <div>
                <div className="apply-profile-card__heading">
                  {t('applyModal.using_digital_profile', {
                    defaultValue: 'Applying with your Digital Profile',
                  })}
                </div>
                <div className="apply-profile-card__sub">
                  {fullName || profile?.email}
                  {profile?.city ? ` • ${profile.city}` : ''}
                </div>
              </div>
            </div>

            <div className="apply-profile-card__meta">
              <span
                className={`apply-score-pill ${
                  score >= 70 ? 'apply-score-pill--good' : 'apply-score-pill--warn'
                }`}
              >
                CV {score}%
              </span>
              <Link to="/profile" className="apply-profile-card__edit" onClick={onClose}>
                {t('applyModal.edit_cv', { defaultValue: 'Edit CV' })}
              </Link>
            </div>
          </div>

          {matchedSkills.length > 0 && (
            <div className="apply-profile-card__skills">
              <span className="apply-profile-card__skills-label">
                {t('applyModal.matching_skills', { defaultValue: 'Matching skills:' })}
              </span>
              {matchedSkills.map((skill) => (
                <span key={skill} className="apply-skill-tag">
                  {skill}
                </span>
              ))}
            </div>
          )}

          {score < 60 && (
            <p className="apply-profile-card__warning">
              {t('applyModal.low_score_hint', {
                defaultValue:
                  'Your profile is under 60% complete. Adding experience or skills increases your response rate.',
              })}
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="apply-modal__form">
          <div className="apply-modal__field-head">
            <label htmlFor="apply-cover-note" className="apply-modal__label">
              {t('applyModal.message_label', { defaultValue: 'Message to employer' })}
              <span className="apply-modal__optional">
                ({t('common.optional', { defaultValue: 'Optional' })})
              </span>
            </label>
          </div>

          <div className="apply-templates" role="group" aria-label="Message templates">
            {templates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                className={`apply-template-chip ${
                  selectedTemplate === tpl.id ? 'apply-template-chip--active' : ''
                }`}
                onClick={() => handleSelectTemplate(tpl)}
              >
                {tpl.label}
              </button>
            ))}
          </div>

          <textarea
            id="apply-cover-note"
            className="apply-modal__textarea"
            rows={5}
            maxLength={maxChars}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value)
              if (selectedTemplate !== 'custom') setSelectedTemplate('custom')
            }}
            placeholder={t('applyModal.message_placeholder', {
              defaultValue: 'Briefly introduce yourself or highlight why you are a great fit for this role...',
            })}
          />

          <div className="apply-modal__helper-row">
            <span className="apply-modal__privacy-note">
              {t('applyModal.phone_privacy_note', {
                defaultValue: 'Your phone number will be shared with this employer once you apply.',
              })}
            </span>
            <span className="apply-modal__counter">
              {message.length}/{maxChars}
            </span>
          </div>

          {error && <div className="auth-alert auth-alert--error">{error}</div>}

          <div className="apply-modal__actions">
            <button
              type="button"
              className="auth-btn auth-btn--secondary"
              style={{ width: 'auto', padding: '10px 18px' }}
              onClick={onClose}
              disabled={submitting}
            >
              {t('common.cancel', { defaultValue: 'Cancel' })}
            </button>
            <button
              type="submit"
              className="auth-btn auth-btn--primary"
              style={{ width: 'auto', padding: '10px 22px' }}
              disabled={submitting}
            >
              {submitting
                ? t('applyModal.submitting', { defaultValue: 'Submitting...' })
                : t('applyModal.submit', { defaultValue: 'Submit application' })}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
