import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { supabase } from '../lib/supabaseClient'
import { calculateProfileScore } from '../lib/profileHelpers'

export default function ApplyJobModal({ job, profile, onClose, onSuccess }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage?.split('-')[0] || 'ro'

  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const maxChars = 1000
  const companyName = job?.companies?.name || job?.company_name || ''
  const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ')
  const initials = [profile?.first_name?.[0], profile?.last_name?.[0]]
    .filter(Boolean)
    .join('')
    .toUpperCase() || '?'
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
      .slice(0, 4)
  }, [profile?.skills, job])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, submitting])

  const handleInsertIntro = () => {
    const role = job?.title || ''
    const comp = companyName || ''
    const skillsText =
      matchedSkills.length > 0
        ? lang === 'en'
          ? ` I have hands-on experience with ${matchedSkills.join(', ')}.`
          : ` Am experiență practică cu ${matchedSkills.join(', ')}.`
        : ''

    if (lang === 'en') {
      setMessage(
        `Hi,\n\nI'm applying for the ${role} role${comp ? ` at ${comp}` : ''}.${skillsText} You can find my full work history and projects in my attached digital profile.\n\nBest,\n${fullName}`
      )
    } else {
      setMessage(
        `Bună ziua,\n\nAplic pentru poziția de ${role}${comp ? ` la ${comp}` : ''}.${skillsText} Detaliile complete despre experiența și proiectele mele sunt în profilul meu digital atașat.\n\nMulțumesc,\n${fullName}`
      )
    }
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
        cover_letter: message.trim(),
        cv_type: 'digital',
        status: 'noua',
      })
      .select()
      .single()

    setSubmitting(false)

    if (insertError) {
      if (insertError.code === '23505') {
        setError(t('applyModal.already_applied', { defaultValue: 'You have already applied to this job.' }))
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
            <span className="apply-modal__eyebrow">{companyName}</span>
            <h2 id="apply-modal-title" className="apply-modal__title">
              {job?.title}
            </h2>
          </div>

          <button
            type="button"
            className="apply-modal__close"
            onClick={onClose}
            disabled={submitting}
            aria-label={t('common.close', { defaultValue: 'Close' })}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Rezumat neutru al profilului atașat */}
        <div className="apply-candidate-box">
          <div className="apply-candidate-box__row">
            <div className="apply-candidate-box__avatar" aria-hidden="true">
              {initials}
            </div>
            <div className="apply-candidate-box__info">
              <div className="apply-candidate-box__name">
                {fullName || profile?.email}
                <span className="apply-candidate-box__score">• CV {score}%</span>
              </div>
              <div className="apply-candidate-box__meta">
                {[profile?.city, profile?.email].filter(Boolean).join(' · ')}
              </div>
            </div>
            <Link to="/profile" className="apply-candidate-box__edit" onClick={onClose}>
              {t('applyModal.edit_cv', { defaultValue: 'Edit profile' })}
            </Link>
          </div>

          {matchedSkills.length > 0 && (
            <div className="apply-candidate-box__match">
              <span>{t('applyModal.matching_skills', { defaultValue: 'Matched:' })}</span>
              {matchedSkills.map((skill) => (
                <span key={skill} className="apply-candidate-box__tag">
                  {skill}
                </span>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="apply-modal__form">
          <div className="apply-modal__label-row">
            <label htmlFor="apply-cover-note" className="apply-modal__label">
              {t('applyModal.message_label', { defaultValue: 'Note to hiring team' })}{' '}
              <span className="apply-modal__optional">
                ({t('common.optional', { defaultValue: 'optional' })})
              </span>
            </label>

            {!message.trim() && (
              <button
                type="button"
                className="apply-modal__template-link"
                onClick={handleInsertIntro}
              >
                {t('applyModal.insert_intro', { defaultValue: 'Insert short intro' })}
              </button>
            )}
          </div>

          <textarea
            id="apply-cover-note"
            className="apply-modal__textarea"
            rows={4}
            maxLength={maxChars}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t('applyModal.message_placeholder', {
              defaultValue: 'Add a short note about relevant projects or availability...',
            })}
          />

          <div className="apply-modal__footer-meta">
            <span>
              {t('applyModal.phone_privacy_note', {
                defaultValue: 'Your digital profile and phone number are shared only with this employer.',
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
              style={{ width: 'auto', padding: '9px 16px', fontSize: '14px' }}
              onClick={onClose}
              disabled={submitting}
            >
              {t('common.cancel', { defaultValue: 'Cancel' })}
            </button>
            <button
              type="submit"
              className="auth-btn auth-btn--primary"
              style={{ width: 'auto', padding: '9px 20px', fontSize: '14px' }}
              disabled={submitting}
            >
              {submitting
                ? t('applyModal.submitting', { defaultValue: 'Sending...' })
                : t('applyModal.submit', { defaultValue: 'Submit application' })}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
