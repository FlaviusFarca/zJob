import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabaseClient'
import { useTranslation } from 'react-i18next'

const STAGES = ['noua', 'vizualizata', 'interviu', 'acceptata', 'respinsa']

export default function ApplicantTriageCard({ application, onUpdated }) {
  const { t } = useTranslation()
  const [status, setStatus] = useState(application.status || 'noua')
  const [rating, setRating] = useState(application.rating || 0)
  const [notes, setNotes] = useState(application.employer_notes || '')
  const [savingNotes, setSavingNotes] = useState(false)
  const [notesSaved, setNotesSaved] = useState(false)

  const candidate = application.profiles || {}
  const fullName =
    [candidate.first_name, candidate.last_name].filter(Boolean).join(' ') ||
    candidate.full_name ||
    'Candidat'

  const handleStatusChange = async (nextStatus) => {
    setStatus(nextStatus)
    const { error } = await supabase
      .from('applications')
      .update({ status: nextStatus })
      .eq('id', application.id)

    if (!error) {
      onUpdated?.(application.id, { status: nextStatus })
    }
  }

  const handleRatingChange = async (nextRating) => {
    const finalRating = nextRating === rating ? null : nextRating
    setRating(finalRating || 0)
    const { error } = await supabase
      .from('applications')
      .update({ rating: finalRating })
      .eq('id', application.id)

    if (!error) {
      onUpdated?.(application.id, { rating: finalRating })
    }
  }

  const handleSaveNotes = async () => {
    setSavingNotes(true)
    setNotesSaved(false)
    const { error } = await supabase
      .from('applications')
      .update({ employer_notes: notes.trim() || null })
      .eq('id', application.id)

    setSavingNotes(false)
    if (!error) {
      setNotesSaved(true)
      onUpdated?.(application.id, { employer_notes: notes.trim() || null })
      setTimeout(() => setNotesSaved(false), 2500)
    }
  }

  return (
    <div style={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '10px', padding: '20px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '14px', marginBottom: '14px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#111827', margin: 0 }}>{fullName}</h3>
            {candidate.username && (
              <Link
                to={`/p/${candidate.username}`}
                target="_blank"
                style={{ fontSize: '0.8rem', fontWeight: 600, color: '#059669', textDecoration: 'none' }}
              >
                {t('triage.view_profile')} ↗
              </Link>
            )}
          </div>
          <div style={{ fontSize: '0.8125rem', color: '#6b7280', marginTop: '3px' }}>
            {[candidate.city, candidate.country, candidate.phone].filter(Boolean).join(' · ')}
          </div>
        </div>

        {/* Rating 1-5 stele */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }} aria-label={t('triage.rating_label')}>
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => handleRatingChange(star)}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                fontSize: '1.15rem',
                color: star <= rating ? '#f59e0b' : '#d1d5db',
                padding: '0 2px',
                lineHeight: 1,
              }}
            >
              ★
            </button>
          ))}
        </div>
      </div>

      {/* Selector etapă recrutare */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '14px' }}>
        {STAGES.map((st) => {
          const active = status === st
          return (
            <button
              key={st}
              type="button"
              onClick={() => handleStatusChange(st)}
              style={{
                padding: '6px 12px',
                borderRadius: '999px',
                fontSize: '0.78rem',
                fontWeight: active ? 700 : 500,
                border: active ? '1.5px solid #059669' : '1px solid #d1d5db',
                backgroundColor: active ? '#ecfdf5' : '#ffffff',
                color: active ? '#047857' : '#374151',
                cursor: 'pointer',
              }}
            >
              {t(`triage.status_${st}`)}
            </button>
          )
        })}
      </div>

      {/* Note interne echipă */}
      <div style={{ backgroundColor: '#f9fafb', border: '1px solid #f3f4f6', borderRadius: '8px', padding: '12px' }}>
        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#4b5563', marginBottom: '6px' }}>
          {t('triage.notes_label')}
        </label>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t('triage.notes_placeholder')}
          style={{
            width: '100%',
            padding: '8px 10px',
            fontSize: '0.835rem',
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            backgroundColor: '#ffffff',
            fontFamily: 'inherit',
            resize: 'vertical',
            boxSizing: 'border-box',
          }}
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '10px', marginTop: '8px' }}>
          {notesSaved && (
            <span style={{ fontSize: '0.78rem', color: '#047857', fontWeight: 600 }}>
              ✓ {t('triage.notes_saved')}
            </span>
          )}
          <button
            type="button"
            onClick={handleSaveNotes}
            disabled={savingNotes}
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid #d1d5db',
              borderRadius: '6px',
              padding: '5px 12px',
              fontSize: '0.78rem',
              fontWeight: 600,
              color: '#111827',
              cursor: 'pointer',
            }}
          >
            {t('triage.save_notes')}
          </button>
        </div>
      </div>
    </div>
  )
}