import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const NOTIFICATION_WEBHOOK_SECRET = Deno.env.get('NOTIFICATION_WEBHOOK_SECRET') ?? ''
const APP_BASE_URL = 'https://zjob.ro'

// Only send emails for high-priority candidate/employer notifications
const CRITICAL_TITLES = new Set([
  'Invitație la interviu',
  'Aplicație acceptată',
  'Aplicație actualizată',
  'Interviu acceptat',
  'Interviu respins',
  'Companie verificată',
  'Verificare companie respinsă',
])

function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function safeRelativePath(link: unknown): string {
  if (typeof link !== 'string') return ''
  const trimmed = link.trim()
  if (!/^\/(?!\/)[a-zA-Z0-9\-_\/?=&%#.+]*$/.test(trimmed)) return ''
  return trimmed
}

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder()
  const ab = enc.encode(a)
  const bb = enc.encode(b)
  if (ab.length !== bb.length) return false
  let diff = 0
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i] ^ bb[i]
  }
  return diff === 0
}

function getPreferenceKey(title: string): string | null {
  if (title.includes('interviu') || title.includes('Interviu')) return 'interviews'
  if (title.includes('Aplicație')) return 'application_updates'
  return null
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // Require shared webhook secret configured on the Supabase DB Webhook
  const providedSecret = req.headers.get('x-webhook-secret') ?? ''
  if (!NOTIFICATION_WEBHOOK_SECRET || !timingSafeEqual(providedSecret, NOTIFICATION_WEBHOOK_SECRET)) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  try {
    if (!RESEND_API_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return new Response(JSON.stringify({ error: 'Server configuration error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const payload = await req.json()
    const record = payload?.record
    if (!record?.id || !record?.user_id || !record?.title) {
      return new Response(JSON.stringify({ skipped: 'Invalid payload' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (!CRITICAL_TITLES.has(record.title)) {
      return new Response(JSON.stringify({ skipped: 'Non-critical notification' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

    // Verify notification record actually exists in DB (prevents forged payloads)
    const { data: notifRow, error: notifErr } = await supabase
      .from('notifications')
      .select('id, user_id, title, message, link')
      .eq('id', record.id)
      .eq('user_id', record.user_id)
      .maybeSingle()

    if (notifErr || !notifRow || notifRow.title !== record.title) {
      return new Response(JSON.stringify({ error: 'Notification record not verified' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // Check user email notification preferences
    const prefKey = getPreferenceKey(notifRow.title)
    const { data: profile } = await supabase
      .from('profiles')
      .select('email_preferences, first_name')
      .eq('id', notifRow.user_id)
      .maybeSingle()

    if (prefKey && profile?.email_preferences && profile.email_preferences[prefKey] === false) {
      return new Response(JSON.stringify({ skipped: 'User opted out' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // Resolve recipient email
    const { data: userData, error: userErr } = await supabase.auth.admin.getUserById(notifRow.user_id)
    const recipientEmail = userData?.user?.email
    if (userErr || !recipientEmail) {
      return new Response(JSON.stringify({ skipped: 'Recipient email not found' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const safeTitle = escapeHtml(notifRow.title)
    const safeMessage = escapeHtml(notifRow.message)
    const safeLinkPath = safeRelativePath(notifRow.link)
    const actionUrl = safeLinkPath ? `${APP_BASE_URL}${safeLinkPath}` : `${APP_BASE_URL}/dashboard`

    const htmlBody = `
      <div style="font-family: 'DM Sans', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a;">
        <h2 style="margin: 0 0 12px; font-size: 20px; color: #0f172a;">${safeTitle}</h2>
        <p style="margin: 0 0 20px; font-size: 15px; line-height: 1.6; color: #334155;">${safeMessage}</p>
        <a href="${escapeHtml(actionUrl)}" style="display: inline-block; padding: 10px 18px; background: #059669; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px;">
          Vezi în zJob
        </a>
        <p style="margin: 24px 0 0; font-size: 12px; color: #64748b;">
          Poți gestiona preferințele de notificare din Setări cont pe zJob.
        </p>
      </div>
    `

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'zJob <notificari@zjob.ro>',
        to: [recipientEmail],
        subject: `zJob: ${notifRow.title}`,
        html: htmlBody,
      }),
    })

    if (!resendRes.ok) {
      console.error('Resend API error status:', resendRes.status)
      return new Response(JSON.stringify({ error: 'Email delivery failed' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify({ sent: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    console.error('send-notification-email error:', err)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
})
