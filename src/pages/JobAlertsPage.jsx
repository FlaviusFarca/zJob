import { useState, useEffect } from 'react'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'

export default function JobAlertsPage() {
  const { profile } = useAuth()
  const { t } = useTranslation()
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(true)

  // Form state
  const [keyword, setKeyword] = useState('')
  const [country, setCountry] = useState('')
  const [city, setCity] = useState('')
  const [isRemote, setIsRemote] = useState(false)
  const [experienceLevel, setExperienceLevel] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetchAlerts()
  }, [])

  const fetchAlerts = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('job_alerts')
      .select('*')
      .order('created_at', { ascending: false })
    
    if (!error && data) {
      setAlerts(data)
    }
    setLoading(false)
  }

  const handleAddAlert = async (e) => {
    e.preventDefault()
    if (!keyword && !experienceLevel && !isRemote && !country && !city) return // Nu are sens alerta goala

    setSaving(true)
    const { error } = await supabase.from('job_alerts').insert({
      user_id: profile.id,
      keyword: keyword || null,
      country: country || null,
      city: city || null,
      is_remote: isRemote || false,
      experience_level: experienceLevel || null
    })
    setSaving(false)

    if (!error) {
      setKeyword('')
      setCountry('')
      setCity('')
      setIsRemote(false)
      setExperienceLevel('')
      fetchAlerts()
    } else {
      alert(`${t('jobAlerts.create_error')}: ${error.message}`)
    }
  }

  const handleDeleteAlert = async (id) => {
    const { error } = await supabase.from('job_alerts').delete().eq('id', id)
    if (!error) {
      setAlerts(alerts.filter(a => a.id !== id))
    }
  }

  return (
    <div className="job-board job-alerts-page" style={{ minHeight: '100vh', background: 'var(--c-bg)' }}>
      <div className="job-board__container" style={{ maxWidth: '800px', margin: '0 auto', padding: '40px 24px' }}>
        <div style={{ background: '#fff', borderRadius: '12px', padding: '32px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <h1 style={{ margin: 0, fontSize: '24px', color: '#0f172a' }}>{t('jobAlerts.title')}</h1>
            <span style={{ fontSize: '14px', background: 'var(--c-accent)', color: '#fff', padding: '4px 12px', borderRadius: '99px' }}>
              {t('jobAlerts.active_count', { count: alerts.length })}
            </span>
          </div>

          <p style={{ color: '#64748b', marginBottom: '32px' }}>
            {t('jobAlerts.intro')}
          </p>

          <form onSubmit={handleAddAlert} style={{ background: '#f8fafc', padding: '24px', borderRadius: '12px', marginBottom: '40px', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div style={{ flex: '1 1 200px' }}>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, color: '#475569', marginBottom: '8px' }}>{t('jobAlerts.keyword')}</label>
              <input
                type="text"
                placeholder={t('jobAlerts.keyword_placeholder')}
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
            </div>

            <div style={{ flex: '1 1 150px' }}>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, color: '#475569', marginBottom: '8px' }}>{t('jobAlerts.country')}</label>
              <input
                type="text"
                placeholder={t('jobAlerts.country_placeholder')}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
            </div>

            <div style={{ flex: '1 1 150px' }}>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, color: '#475569', marginBottom: '8px' }}>{t('jobAlerts.city')}</label>
              <input
                type="text"
                placeholder={t('jobAlerts.city_placeholder')}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
            </div>
            
            <div style={{ flex: '1 1 150px' }}>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, color: '#475569', marginBottom: '8px' }}>{t('jobAlerts.level')}</label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff' }}
              >
                <option value="">{t('jobAlerts.any_level')}</option>
                <option value="internship">Internship</option>
                <option value="junior">{t('jobAlerts.junior')}</option>
                <option value="mid">{t('jobAlerts.mid')}</option>
                <option value="senior">{t('jobAlerts.senior')}</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '0 0 auto', paddingBottom: '10px' }}>
              <input 
                type="checkbox" 
                id="remote_chk" 
                checked={isRemote}
                onChange={(e) => setIsRemote(e.target.checked)}
                style={{ width: '18px', height: '18px', accentColor: 'var(--c-accent)' }}
              />
              <label htmlFor="remote_chk" style={{ fontSize: '15px', color: '#1e293b', fontWeight: 500, cursor: 'pointer' }}>{t('jobAlerts.remote_only')}</label>
            </div>

            <button
              type="submit"
              disabled={saving}
              style={{ flex: '0 0 auto', padding: '10px 24px', background: 'var(--c-accent)', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', opacity: saving ? 0.7 : 1 }}
            >
              {saving ? t('jobAlerts.saving') : `+ ${t('jobAlerts.add_alert')}`}
            </button>
          </form>

          <div>
            <h2 style={{ fontSize: '18px', color: '#1e293b', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px', marginBottom: '20px' }}>{t('jobAlerts.your_alerts')}</h2>
            
            {loading ? (
              <div style={{ padding: '20px', textAlign: 'center', color: '#64748b' }}>{t('jobAlerts.loading')}</div>
            ) : alerts.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', background: '#f8fafc', borderRadius: '8px', color: '#94a3b8' }}>
                {t('jobAlerts.empty')}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {alerts.map(alert => (
                  <div key={alert.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#fff' }}>
                    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                      {alert.keyword && (
                        <span style={{ background: '#f1f5f9', padding: '4px 10px', borderRadius: '6px', fontSize: '14px', fontWeight: 500, color: '#334155' }}>
                          🔍 {alert.keyword}
                        </span>
                      )}
                      {alert.country && (
                        <span style={{ background: '#fef3c7', padding: '4px 10px', borderRadius: '6px', fontSize: '14px', fontWeight: 500, color: '#92400e' }}>
                          🌍 {alert.country}
                        </span>
                      )}
                      {alert.city && (
                        <span style={{ background: '#e0e7ff', padding: '4px 10px', borderRadius: '6px', fontSize: '14px', fontWeight: 500, color: '#3730a3' }}>
                          📍 {alert.city}
                        </span>
                      )}
                      {alert.experience_level && (
                        <span style={{ background: '#f1f5f9', padding: '4px 10px', borderRadius: '6px', fontSize: '14px', fontWeight: 500, color: '#334155' }}>
                          📈 {t('jobAlerts.level')}: {alert.experience_level}
                        </span>
                      )}
                      {alert.is_remote && (
                        <span style={{ background: '#f0fdf4', padding: '4px 10px', borderRadius: '6px', fontSize: '14px', fontWeight: 500, color: '#166534' }}>
                          🏠 Remote
                        </span>
                      )}
                    </div>
                    
                    <button
                      onClick={() => handleDeleteAlert(alert.id)}
                      style={{ background: 'transparent', border: 'none', color: '#dc2626', fontWeight: 500, cursor: 'pointer', padding: '8px' }}
                      title={t('jobAlerts.delete_alert')}
                    >
                      {t('jobAlerts.delete')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
