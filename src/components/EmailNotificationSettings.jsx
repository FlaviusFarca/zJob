import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../lib/AuthProvider'

const DEFAULT_PREFS = {
  new_application: true,
  interview: true,
  application_status: true,
  messages: true,
  job_alerts: true,
}

export default function EmailNotificationSettings() {
  const { profile, refreshProfile } = useAuth()
  const [prefs, setPrefs] = useState(DEFAULT_PREFS)
  const [saving, setSaving] = useState(false)
  const [savedNotice, setSavedNotice] = useState(false)

  useEffect(() => {
    if (profile?.email_preferences) {
      setPrefs({ ...DEFAULT_PREFS, ...profile.email_preferences })
    }
  }, [profile])

  const isEmployer = profile?.role === 'employer' || profile?.role === 'angajator'

  const items = isEmployer
    ? [
        {
          key: 'new_application',
          title: 'New applications received',
          desc: 'Get an email whenever a candidate applies to one of your job listings.',
        },
        {
          key: 'messages',
          title: 'Candidate messages',
          desc: 'Get an email when a candidate replies in an application thread.',
        },
      ]
    : [
        {
          key: 'interview',
          title: 'Interview invitations & schedules',
          desc: 'Receive email alerts with date, time, and meeting link when invited to an interview.',
        },
        {
          key: 'application_status',
          title: 'Application status updates',
          desc: 'Get notified by email when your application is accepted.',
        },
        {
          key: 'messages',
          title: 'Employer messages',
          desc: 'Get an email when an employer sends you a message.',
        },
        {
          key: 'job_alerts',
          title: 'Saved job alerts',
          desc: 'Receive email notifications when new jobs match your saved alerts.',
        },
      ]

  const handleToggle = async (key) => {
    if (!profile?.id || saving) return
    const nextPrefs = { ...prefs, [key]: !prefs[key] }
    setPrefs(nextPrefs)
    setSaving(true)
    setSavedNotice(false)

    const { error } = await supabase
      .from('profiles')
      .update({ email_preferences: nextPrefs })
      .eq('id', profile.id)

    setSaving(false)
    if (!error) {
      setSavedNotice(true)
      if (refreshProfile) refreshProfile()
      setTimeout(() => setSavedNotice(false), 2500)
    }
  }

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #e5e7eb',
        borderRadius: '12px',
        padding: '20px',
        marginTop: '20px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
        <div>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#111827', margin: 0 }}>
            Email notification preferences
          </h3>
          <p style={{ fontSize: '0.82rem', color: '#6b7280', marginTop: '4px' }}>
            Choose which email notifications you want to receive from zJob.
          </p>
        </div>
        {savedNotice && (
          <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#047857' }}>✓ Saved</span>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {items.map((item) => (
          <label
            key={item.key}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
              padding: '12px',
              borderRadius: '8px',
              border: '1px solid #f3f4f6',
              cursor: 'pointer',
            }}
          >
            <div>
              <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#111827' }}>{item.title}</div>
              <div style={{ fontSize: '0.78rem', color: '#6b7280', marginTop: '2px' }}>{item.desc}</div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(prefs[item.key])}
              onChange={() => handleToggle(item.key)}
              style={{ width: '18px', height: '18px', accentColor: '#059669', cursor: 'pointer' }}
            />
          </label>
        ))}
      </div>
    </div>
  )
}
