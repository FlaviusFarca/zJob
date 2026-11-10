import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../lib/AuthProvider'
import { useTranslation } from 'react-i18next'

export default function ChatWindow({ applicationId, otherUser }) {
  const { profile } = useAuth()
  const { t, i18n } = useTranslation()
  const [messages, setMessages] = useState([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const messagesEndRef = useRef(null)
  const chatRef = useRef(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const chat = chatRef.current
    if (!chat) return undefined

    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true)
      return undefined
    }

    const observer = new IntersectionObserver(([entry]) => {
      setIsVisible(entry.isIntersecting)
    }, { rootMargin: '200px' })
    observer.observe(chat)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!profile?.id || !applicationId || !isVisible) return
    let cancelled = false

    const fetchMessages = async () => {
      const { data, error } = await supabase
        .from('messages')
        .select('id, application_id, sender_id, receiver_id, content, is_read, created_at')
        .eq('application_id', applicationId)
        .order('created_at', { ascending: false })
        .limit(100)

      if (!error && data) {
        if (cancelled) return
        const latestMessages = data.reverse()
        setMessages(current => {
          const merged = new Map(current.map(message => [message.id, message]))
          latestMessages.forEach(message => merged.set(message.id, message))
          return [...merged.values()].sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(-100)
        })
        
        // Mark as read where receiver_id is me
        const unreadIds = latestMessages.filter(m => m.receiver_id === profile.id && !m.is_read).map(m => m.id)
        if (unreadIds.length > 0) {
          await supabase.from('messages').update({ is_read: true }).in('id', unreadIds)
        }
      }
      if (!cancelled) setLoading(false)
    }

    fetchMessages()

    const subscription = supabase
      .channel(`chat-${applicationId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `application_id=eq.${applicationId}` }, async (payload) => {
        if (payload.eventType === 'INSERT') {
          const message = payload.new
          setMessages(current => current.some(item => item.id === message.id)
            ? current
            : [...current, message].sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(-100))
          if (message.receiver_id === profile.id && !message.is_read) {
            await supabase.from('messages').update({ is_read: true }).eq('id', message.id)
            setMessages(current => current.map(item => item.id === message.id ? { ...item, is_read: true } : item))
          }
        } else if (payload.eventType === 'UPDATE') {
          setMessages(current => current.map(item => item.id === payload.new.id ? payload.new : item))
        } else if (payload.eventType === 'DELETE') {
          setMessages(current => current.filter(item => item.id !== payload.old.id))
        }
      })
      .subscribe()

    return () => {
      cancelled = true
      supabase.removeChannel(subscription)
    }
  }, [applicationId, profile?.id, isVisible])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSendMessage = async (e) => {
    e.preventDefault()
    if (!newMessage.trim()) return

    const msgText = newMessage
    setNewMessage('')

    const { data, error } = await supabase
      .from('messages')
      .insert({
        application_id: applicationId,
        sender_id: profile.id,
        receiver_id: otherUser.id,
        content: msgText
      })
      .select()
      .single()

    if (!error && data) {
      setMessages(prev => prev.some(message => message.id === data.id)
        ? prev
        : [...prev, data].slice(-100))
    }
  }

  return (
    <div ref={chatRef} style={{ display: 'flex', flexDirection: 'column', height: '400px', border: '1px solid var(--c-border)', borderRadius: 'var(--radius-lg)', background: 'var(--c-bg)', overflow: 'hidden', marginTop: '24px' }}>
      {/* Header */}
      <div style={{ padding: '16px', borderBottom: '1px solid var(--c-border)', background: '#f8fafc', display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--c-accent)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
          {otherUser?.first_name?.[0]}{otherUser?.last_name?.[0]}
        </div>
        <div>
          <div style={{ fontWeight: 600 }}>{otherUser?.first_name} {otherUser?.last_name}</div>
          <div style={{ fontSize: '12px', color: 'var(--c-text-secondary)' }}>{t('chat.active')}</div>
        </div>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, padding: '16px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {loading ? (
          <div style={{ textAlign: 'center', color: 'var(--c-text-secondary)', fontSize: '14px', marginTop: 'auto', marginBottom: 'auto' }}>{t('chat.loading')}</div>
        ) : messages.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--c-text-secondary)', fontSize: '14px', marginTop: 'auto', marginBottom: 'auto' }}>
            {t('chat.empty')}
          </div>
        ) : (
          messages.map(msg => {
            const isMe = msg.sender_id === profile.id
            return (
              <div key={msg.id} style={{ alignSelf: isMe ? 'flex-end' : 'flex-start', maxWidth: '70%' }}>
                <div style={{ 
                  background: isMe ? 'var(--c-accent)' : '#e2e8f0', 
                  color: isMe ? '#fff' : 'var(--c-dark)', 
                  padding: '10px 14px', 
                  borderRadius: isMe ? '16px 16px 0 16px' : '16px 16px 16px 0',
                  fontSize: '14px',
                  lineHeight: 1.4
                }}>
                  {msg.content}
                </div>
                <div style={{ fontSize: '10px', color: 'var(--c-text-secondary)', marginTop: '4px', textAlign: isMe ? 'right' : 'left' }}>
                  {new Date(msg.created_at).toLocaleTimeString(i18n.resolvedLanguage?.startsWith('en') ? 'en-GB' : 'ro-RO', { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            )
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Form */}
      <form onSubmit={handleSendMessage} style={{ padding: '16px', borderTop: '1px solid var(--c-border)', display: 'flex', gap: '12px', background: '#fff' }}>
        <input 
          type="text" 
          value={newMessage}
          onChange={e => setNewMessage(e.target.value)}
          placeholder={t('chat.placeholder')}
          style={{ flex: 1, padding: '12px 16px', borderRadius: '24px', border: '1px solid var(--c-border)', outline: 'none' }}
        />
        <button type="submit" disabled={!newMessage.trim()} style={{ background: newMessage.trim() ? 'var(--c-accent)' : '#cbd5e1', color: '#fff', border: 'none', borderRadius: '24px', padding: '0 24px', fontWeight: 600, cursor: newMessage.trim() ? 'pointer' : 'not-allowed', transition: 'all 0.2s' }}>
          {t('chat.send')}
        </button>
      </form>
    </div>
  )
}
