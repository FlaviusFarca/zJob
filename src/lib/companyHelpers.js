const FREE_EMAIL_PROVIDERS = new Set([
  'gmail.com',
  'yahoo.com',
  'yahoo.ro',
  'outlook.com',
  'hotmail.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
  'live.com',
  'aol.com',
])

export function extractEmailDomain(email) {
  if (!email || !email.includes('@')) return ''
  return email.split('@')[1].trim().toLowerCase()
}

export function extractWebsiteDomain(websiteUrl) {
  if (!websiteUrl || !websiteUrl.trim()) return ''
  try {
    const withProtocol = /^https?:\/\//i.test(websiteUrl.trim())
      ? websiteUrl.trim()
      : `https://${websiteUrl.trim()}`
    const hostname = new URL(withProtocol).hostname.toLowerCase()
    return hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export function evaluateDomainVerification(userEmail, websiteUrl) {
  const emailDomain = extractEmailDomain(userEmail)
  const siteDomain = extractWebsiteDomain(websiteUrl)

  if (!siteDomain) {
    return { domain: null, isDomainVerified: false }
  }

  const isCorporateEmail = Boolean(emailDomain) && !FREE_EMAIL_PROVIDERS.has(emailDomain)
  const matches = isCorporateEmail && (emailDomain === siteDomain || emailDomain.endsWith(`.${siteDomain}`))

  return {
    domain: siteDomain,
    isDomainVerified: matches,
  }
}