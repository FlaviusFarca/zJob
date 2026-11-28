const LEGAL_FORMS_REGEX =
  /(?:^|(?<=[\s,./-]))(?:s\.?\s*r\.?\s*l\.?|s\.?\s*a\.?|p\.?\s*f\.?\s*a\.?|i\.?\s*i\.?|i\.?\s*f\.?|s\.?\s*c\.?|s\.?\s*n\.?\s*c\.?|s\.?\s*c\.?\s*s\.?|r\.?\s*a\.?|l\.?\s*l\.?\s*c\.?|inc\.?|ltd\.?|limited|gmbh|corp\.?|corporation|co\.?|ag|b\.?\s*v\.?|n\.?\s*v\.?|plc|sas|sarl)(?=$|[\s.,/-])/gi

/**
 * Derive crisp 1-2 character company initials, ignoring parenthetical tags,
 * punctuation, and common legal entity suffixes/prefixes.
 */
export function getCompanyInitials(name) {
  if (typeof name !== 'string' || !name.trim()) return '?'

  const stripped = name
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(LEGAL_FORMS_REGEX, ' ')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .trim()

  let words = stripped ? stripped.split(/\s+/).filter(Boolean) : []

  if (words.length === 0) {
    const fallback = name.replace(/[^\p{L}\p{N}\s]+/gu, ' ').trim()
    words = fallback ? fallback.split(/\s+/).filter(Boolean) : []
  }

  if (words.length === 0) return '?'
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase()
  }

  const camelParts = words[0]
    .split(/(?<=\p{Ll})(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})/gu)
    .filter(Boolean)

  if (camelParts.length >= 2) {
    return (camelParts[0][0] + camelParts[1][0]).toUpperCase()
  }

  return words[0].slice(0, 2).toUpperCase()
}
