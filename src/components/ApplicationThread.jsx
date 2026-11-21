import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../lib/AuthProvider'
import { useTranslation } from 'react-i18next'

export default function ApplicationThread({ applicationId, isEmployer = false, onInterviewScheduled }) {
  const { profile } = useAuth()
  const { t, i18n } = useTranslation()

  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)

  // Formular programare interviu (doar pentru angajator)
  const [showScheduler, setShowScheduler] = useState(false)
  const [interviewDate, setInterviewDate] = useState('')
  const [interviewTime, setInterviewTime] = useState('11:00')
  const [interviewFormat, setInterviewFormat] = useState('online')
  const [interviewLocationOrLink, setInterviewLocationOrLink] = useState('')

  useEffect(() => {
    if (!applicationId) return
    let mounted = true

    async function fetchMessages() {
      setLoading(true)
      const { data } = await supabase
        .from('application_messages')
        .select('id, sender_id, message_type, body, interview_details, created_at, profiles ( first_name, last_name, username )')
        .eq('application_id', applicationId)
        .order('created_at', { ascending: true })

      if (mounted) {
        setMessages(data || [])
        setLoading(false)
      }
    }

    fetchMessages()

    const channel = supabase
      .channel(`app-thread-${applicationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'application_messages',
          filter: `application_id=eq.${applicationId}`,
        },
        (payload) => {
          setMessages((prev) => {
            if (prev.some((m) => m.id === payload.new.id)) return prev
            return [...prev, payload.new]
          })
        }
      )
      .subscribe()

    return () => {
      mounted = false
      supabase.removeChannel(channel)
    }
  }, [applicationId])

  const handleSendText = async (e) => {
    e.preventDefault()
    const clean = text.trim()
    if (!clean || !profile?.id || sending) return

    setSending(true)
    const { data, error } = await supabase
      .from('application_messages')
      .insert({
        application_id: applicationId,
        sender_id: profile.id,
        message_type: 'text',
        body: clean,
      })
      .select()
      .single()

    setSending(false)
    if (!error && data) {
      setText('')
      setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data]))
    }
  }

  const handleSendInterviewInvite = async (e) => {
    e.preventDefault()
    if (!interviewDate || !interviewTime || !profile?.id || sending) return

    setSending(true)
    const details = {
      date: interviewDate,
      time: interviewTime,
      format: interviewFormat,
      location_or_link: interviewLocationOrLink.trim(),
    }

    const summaryBody =
      i18n.language === 'ro'
        ? `Invitație la interviu (${interviewFormat === 'online' ? 'Online' : 'La sediu'}) pe ${interviewDate} la ora ${interviewTime}.`
        : `Interview invitation (${interviewFormat === 'online' ? 'Online' : 'On-site'}) on ${interviewDate} at ${interviewTime}.`

    const { data, error } = await supabase
      .from('application_messages')
      .insert({
        application_id: applicationId,
        sender_id: profile.id,
        message_type: 'interview_invite',
        body: summaryBody,
        interview_details: details,
      })
      .select()
      .single()

    setSending(false)
    if (!error && data) {
      setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data]))
      setShowScheduler(false)
      setInterviewLocationOrLink('')
      if (onInterviewScheduled) onInterviewScheduled()
    }
  }

  return (
    <div
      style={{
        backgroundColor: '#f9fafb',
        border: '1px solid #e5e7eb',
        borderRadius: '8px',
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#6b7280' }}>
          {t('thread.heading', { defaultValue: 'Messages & Interview' })}
        </span>

        {isEmployer && (
          <button
            type="button"
            onClick={() => setShowScheduler((v) => !v)}
            style={{
              padding: '4px 10px',
              borderRadius: '6px',
              border: '1px solid #a7f3d0',
              backgroundColor: '#ecfdf5',
              color: '#047857',
              fontSize: '0.75rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {showScheduler
              ? t('thread.cancel_schedule', { defaultValue: 'Cancel' })
              : t('thread.schedule_interview', { defaultValue: '+ Schedule interview' })}
          </button>
        )}
      </div>

      {/* Formular programare interviu */}
      {isEmployer && showScheduler && (
        <form
          onSubmit={handleSendInterviewInvite}
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #d1fae5',
            borderRadius: '8px',
            padding: '10px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
            gap: '8px',
          }}
        >
          <input
            type="date"
            required
            value={interviewDate}
            onChange={(e) => setInterviewDate(e.target.value)}
            style={inputMiniStyle}
          />
          <input
            type="time"
            required
            value={interviewTime}
            onChange={(e) => setInterviewTime(e.target.value)}
            style={inputMiniStyle}
          />
          <select
            value={interviewFormat}
            onChange={(e) => setInterviewFormat(e.target.value)}
            style={inputMiniStyle}
          >
            <option value="online">Online (Meet / Zoom)</option>
            <option value="onsite">{t('jobBoard.on_site', { defaultValue: 'On-site' })}</option>
          </select>
          <input
            type="text"
            value={interviewLocationOrLink}
            onChange={(e) => setInterviewLocationOrLink(e.target.value)}
            placeholder={
              interviewFormat === 'online'
                ? 'https://meet.google.com/...'
                : t('thread.office_address_placeholder', { defaultValue: 'Office address...' })
            }
            style={{ ...inputMiniStyle, gridColumn: 'span 2' }}
          />
          <button
            type="submit"
            disabled={sending}
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: '#059669',
              color: '#ffffff',
              fontSize: '0.78rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {t('thread.send_invite', { defaultValue: 'Send invite' })}
          </button>
        </form>
      )}

      {/* Lista mesaje */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '220px', overflowY: 'auto' }}>
        {loading ? (
          <span style={{ fontSize: '0.78rem', color: '#9ca3af' }}>...</span>
        ) : messages.length === 0 ? (
          <span style={{ fontSize: '0.78rem', color: '#6b7280' }}>
            {t('thread.empty', { defaultValue: 'No messages yet. Start the conversation below.' })}
          </span>
        ) : (
          messages.map((m) => {
            const isMine = m.sender_id === profile?.id
            const isInvite = m.message_type === 'interview_invite'
            return (
              <div
                key={m.id}
                style={{
                  alignSelf: isMine ? 'flex-end' : 'flex-start',
                  maxWidth: '88%',
                  padding: '8px 11px',
                  borderRadius: '8px',
                  fontSize: '0.8rem',
                  lineHeight: 1.45,
                  backgroundColor: isInvite ? '#fef3c7' : isMine ? '#ecfdf5' : '#ffffff',
                  border: isInvite
                    ? '1px solid #fde68a'
                    : isMine
                      ? '1px solid #a7f3d0'
                      : '1px solid #e5e7eb',
                  color: '#111827',
                }}
              >
                {isInvite && m.interview_details && (
                  <div style={{ fontWeight: 700, color: '#92400e', marginBottom: '3px', fontSize: '0.76rem' }}>
                    📅 {m.interview_details.date} · {m.interview_details.time} ({m.interview_details.format})
                  </div>
                )}
                <div>{m.body}</div>
                {isInvite && m.interview_details?.location_or_link && (
                  <div style={{ marginTop: '4px', fontSize: '0.76rem', color: '#047857', wordBreak: 'break-all' }}>
                    {m.interview_details.location_or_link}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Input mesaj rapid */}
      <form onSubmit={handleSendText} style={{ display: 'flex', gap: '6px' }}>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('thread.message_placeholder', { defaultValue: 'Write a message...' })}
          style={{
            flex: 1,
            padding: '7px 10px',
            borderRadius: '6px',
            border: '1px solid #d1d5db',
            fontSize: '0.8rem',
            backgroundColor: '#ffffff',
          }}
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          style={{
            padding: '7px 12px',
            borderRadius: '6px',
            border: 'none',
            backgroundColor: '#059669',
            color: '#ffffff',
            fontSize: '0.78rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {t('thread.send', { defaultValue: 'Send' })}
        </button>
      </form>
    </div>
  )
}

const inputMiniStyle = {
  padding: '6px 8px',
  borderRadius: '6px',
  border: '1px solid #d1d5db',
  fontSize: '0.78rem',
  backgroundColor: '#ffffff',
}