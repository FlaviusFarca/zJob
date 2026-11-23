import { supabase } from './supabaseClient'

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

export function getSafeRedirectPath(rawNext, fallback) {
  if (!rawNext || typeof rawNext !== 'string') return fallback
  const trimmed = rawNext.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback
  }

  try {
    const parsed = new URL(trimmed, 'http://localhost')
    if (parsed.origin !== 'http://localhost') return fallback
    const pathLower = parsed.pathname.toLowerCase()
    if (pathLower === '/auth' || pathLower.startsWith('/auth/')) {
      return fallback
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return fallback
  }
}

export function mapAuthError(error, t, lang = 'en') {
  if (!error) return null
  const isRo = String(lang).toLowerCase().startsWith('ro')
  const code = error.code || ''
  const msg = String(error.message || '').toLowerCase()

  if (code === 'captcha_failed' || msg.includes('captcha')) {
    return t(
      'auth.err_captcha_failed',
      isRo
        ? 'Verificarea de securitate a eșuat. Bifează din nou căsuța și încearcă.'
        : 'Security verification failed. Please complete the captcha and try again.'
    )
  }
  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
    return t('auth.err_invalid_credentials', isRo ? 'Email sau parolă incorectă.' : 'Invalid email or password.')
  }
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
    return t(
      'auth.err_email_not_confirmed',
      isRo ? 'Confirmă adresa de email înainte de autentificare.' : 'Please confirm your email address before signing in.'
    )
  }
  if (code === 'user_already_exists' || msg.includes('already registered')) {
    return t(
      'auth.err_user_exists',
      isRo ? 'Există deja un cont înregistrat cu acest email.' : 'An account with this email already exists.'
    )
  }
  if (code === 'weak_password' || msg.includes('password should be')) {
    return t(
      'auth.err_weak_password',
      isRo ? 'Parola trebuie să aibă cel puțin 8 caractere.' : 'Password must be at least 8 characters long.'
    )
  }
  if (error.status === 429 || code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') {
    return t(
      'auth.err_rate_limit',
      isRo ? 'Prea multe încercări. Așteaptă câteva minute și încearcă din nou.' : 'Too many attempts. Please wait a few minutes and try again.'
    )
  }

  return t('auth.err_generic', isRo ? 'A apărut o eroare. Te rugăm să încerci din nou.' : 'An error occurred. Please try again.')
}

export async function signInUser({ email, password, captchaToken }) {
  return supabase.auth.signInWithPassword({
    email: normalizeEmail(email),
    password,
    options: captchaToken ? { captchaToken } : undefined,
  })
}

export async function signUpUser({ email, password, role, firstName, lastName, companyName, captchaToken }) {
  const safeRole = role === 'angajator' ? 'angajator' : 'candidat'
  return supabase.auth.signUp({
    email: normalizeEmail(email),
    password,
    options: {
      captchaToken: captchaToken || undefined,
      emailRedirectTo: `${window.location.origin}/auth`,
      data: {
        role: safeRole,
        first_name: safeRole === 'candidat' ? firstName.trim() : '',
        last_name: safeRole === 'candidat' ? lastName.trim() : '',
        company_name: safeRole === 'angajator' ? companyName.trim() : undefined,
      },
    },
  })
}

export async function resendConfirmationEmail(email, captchaToken) {
  return supabase.auth.resend({
    type: 'signup',
    email: normalizeEmail(email),
    options: {
      emailRedirectTo: `${window.location.origin}/auth`,
      captchaToken: captchaToken || undefined,
    },
  })
}

export async function requestPasswordReset(email, captchaToken) {
  return supabase.auth.resetPasswordForEmail(normalizeEmail(email), {
    redirectTo: `${window.location.origin}/reset-password`,
    captchaToken: captchaToken || undefined,
  })
}

export async function signOutUser() {
  const { error } = await supabase.auth.signOut()
  if (error) {
    await supabase.auth.signOut({ scope: 'local' })
  }
}
