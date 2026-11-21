import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? ''
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const APP_BASE_URL = Deno.env.get('APP_BASE_URL') ?? 'https://zjob.ro'
const FROM_EMAIL = Deno.env.get('FROM_EMAIL') ?? 'zJob <notificari@zjob.ro>'

// Trimitem email doar pentru evenimente cu impact real (evităm spam-ul)
const CRITICAL_TITLES = new Set([
  'Aplicare nouă primită',
  'Invitație la interviu',
  'Detalii interviu trimise',
  'Aplicare acceptată!',
  'Mesaj nou de la candidat',
  'Mesaj nou de la angajator',
  'Job nou potrivit alertei tale',
])

const PREFERENCE_KEY_BY_TITLE: Record<string, string> = {
  'Aplicare nouă primită': 'new_application',
  'New application received': 'new_application',
  'Invitație la interviu': 'interview',
  'Interview invitation': 'interview',
  'Detalii interviu trimise': 'interview',
  'Interview details sent': 'interview',
  'Aplicare acceptată!': 'application_status',
  'Application accepted!': 'application_status',
  'Mesaj nou de la candidat': 'messages',
  'New message from candidate': 'messages',
  'Mesaj nou de la angajator': 'messages',
  'New message from employer': 'messages',
  'Job nou potrivit alertei tale': 'job_alerts',
  'New job matching your alert': 'job_alerts',
}

Deno.serve(async (req) => {
  try {
    if (!RESEND_API_KEY) {
      return new Response(JSON.stringify({ skipped: 'Missing RESEND_API_KEY' }), { status: 200 })
    }

    const payload = await req.json()
    const record = payload?.record
    if (!record || !record.user_id || !CRITICAL_TITLES.has(record.title)) {
      return new Response(JSON.stringify({ skipped: 'Non-critical notification' }), { status: 200 })
    }

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

    const { data: userData, error: userErr } = await supabaseAdmin.auth.admin.getUserById(record.user_id)
    const recipientEmail = userData?.user?.email
    if (userErr || !recipientEmail) {
      return new Response(JSON.stringify({ skipped: 'Recipient email not found' }), { status: 200 })
    }

    const prefKey = PREFERENCE_KEY_BY_TITLE[record.title]
    if (prefKey) {
      const { data: prof } = await supabaseAdmin
        .from('profiles')
        .select('email_preferences')
        .eq('id', record.user_id)
        .maybeSingle()

      const prefs = prof?.email_preferences as Record<string, boolean> | null
      if (prefs && prefs[prefKey] === false) {
        return new Response(JSON.stringify({ skipped: `Disabled by user preference: ${prefKey}` }), {
          status: 200,
        })
      }
    }

    const actionUrl = record.link
      ? `${APP_BASE_URL.replace(/\/$/, '')}${record.link}`
      : APP_BASE_URL

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111827;">
        <div style="display: inline-block; background: #064e3b; color: #ffffff; font-weight: 700; padding: 6px 12px; border-radius: 8px; margin-bottom: 20px;">
          zJob
        </div>
        <h2 style="font-size: 18px; margin: 0 0 10px; color: #111827;">${record.title}</h2>
        <p style="font-size: 14px; line-height: 1.6; color: #374151; margin: 0 0 22px;">
          ${record.message}
        </p>
        <a href="${actionUrl}" style="display: inline-block; background: #059669; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 10px 18px; border-radius: 8px;">
          Deschide în zJob →
        </a>
        <p style="font-size: 12px; color: #9ca3af; margin-top: 28px; border-top: 1px solid #f3f4f6; padding-top: 14px;">
          Ai primit acest email deoarece ai un cont activ pe zJob.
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
        from: FROM_EMAIL,
        to: [recipientEmail],
        subject: `${record.title} — zJob`,
        html: htmlBody,
      }),
    })

    const result = await resendRes.json()
    return new Response(JSON.stringify({ sent: true, result }), {
      status: resendRes.ok ? 200 : 502,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 })
  }
})