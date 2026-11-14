import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import RepeatableCard from './RepeatableCard'
import { CURRENT_YEAR, moveArrayItem, normalizeUrl } from '../../lib/profileHelpers'

export default function CertificationsSection({ certifications, setCertifications, onDeleteItem }) {
  const { t } = useTranslation()
  const [expandedIdx, setExpandedIdx] = useState(0)

  const addCert = () => {
    setCertifications([{ name: '', issuer: '', year: '', certificate_url: '' }, ...certifications])
    setExpandedIdx(0)
  }

  const updateCert = (index, field, value) => {
    setCertifications((items) => items.map((item, i) => (i === index ? { ...item, [field]: value } : item)))
  }

  const moveCert = (index, direction) => {
    setCertifications((items) => moveArrayItem(items, index, direction))
    if (expandedIdx === index) setExpandedIdx(index + direction)
  }

  return (
    <div id="certifications">
      <button
        type="button"
        onClick={addCert}
        className="auth-btn auth-btn--secondary"
        style={{ width: 'auto', padding: '8px 16px', marginBottom: '24px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
      >
        <span>+</span> {t('profile.add_certification')}
      </button>

      {certifications.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px', background: 'var(--c-bg)', borderRadius: '8px', color: 'var(--c-text-secondary)' }}>
          {t('profile.empty_certifications')}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {certifications.map((cert, idx) => {
            const summaryTitle = cert.name?.trim() || t('profile.untitled_certification', { defaultValue: 'Certificare necompletată' })
            const summarySub = [cert.issuer, cert.year].filter(Boolean).join(' • ')

            return (
              <RepeatableCard
                key={idx}
                title={summaryTitle}
                subtitle={summarySub}
                isExpanded={expandedIdx === idx}
                onToggle={() => setExpandedIdx(expandedIdx === idx ? null : idx)}
                onMoveUp={() => moveCert(idx, -1)}
                onMoveDown={() => moveCert(idx, 1)}
                canMoveUp={idx > 0}
                canMoveDown={idx < certifications.length - 1}
                onRemove={() => onDeleteItem('certifications', cert, idx, summaryTitle)}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '16px' }}>
                  <div>
                    <label className="profile-label">{t('profile.certification_name')}</label>
                    <input
                      type="text"
                      className="profile-input"
                      value={cert.name}
                      onChange={(e) => updateCert(idx, 'name', e.target.value)}
                      placeholder={t('profile.certification_placeholder')}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    <div>
                      <label className="profile-label">{t('profile.issuing_organization')}</label>
                      <input
                        type="text"
                        className="profile-input"
                        value={cert.issuer}
                        onChange={(e) => updateCert(idx, 'issuer', e.target.value)}
                        placeholder={t('profile.issuer_placeholder')}
                      />
                    </div>
                    <div>
                      <label className="profile-label">{t('profile.year_obtained')}</label>
                      <input
                        type="number"
                        className="profile-input"
                        min="1900"
                        max={CURRENT_YEAR}
                        step="1"
                        value={cert.year || ''}
                        onChange={(e) => updateCert(idx, 'year', e.target.value)}
                        placeholder="2024"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="profile-label">
                      {t('profile.certificate_link')} <span className="profile-optional-label">{t('profile.optional')}</span>
                    </label>
                    <input
                      type="url"
                      className="profile-input"
                      value={cert.certificate_url || ''}
                      onChange={(e) => updateCert(idx, 'certificate_url', e.target.value)}
                      onBlur={(e) => updateCert(idx, 'certificate_url', normalizeUrl(e.target.value))}
                      placeholder="https://..."
                    />
                  </div>
                </div>
              </RepeatableCard>
            )
          })}
        </div>
      )}
    </div>
  )
}
