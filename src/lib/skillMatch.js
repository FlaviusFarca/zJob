// src/lib/skillMatch.js
function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function calculateJobSkillMatch(candidateSkills, job) {
  if (!Array.isArray(candidateSkills) || candidateSkills.length === 0 || !job) {
    return { percent: 0, matched: [] }
  }

  const normalizedSkills = Array.from(
    new Set(
      candidateSkills
        .map((s) => (typeof s === 'string' ? s.trim() : s?.name?.trim() || ''))
        .filter(Boolean)
    )
  )

  if (normalizedSkills.length === 0) {
    return { percent: 0, matched: [] }
  }

  const haystack = [job.title, job.requirements, job.description, job.responsibilities]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()

  if (!haystack) {
    return { percent: 0, matched: [] }
  }

  const matched = normalizedSkills.filter((skill) => {
    const token = skill.toLowerCase()
    if (token.length <= 2) {
      const regex = new RegExp(`(^|[^a-z0-9+#.])${escapeRegExp(token)}([^a-z0-9+#.]|$)`, 'i')
      return regex.test(haystack)
    }
    return haystack.includes(token)
  })

  if (matched.length === 0) {
    return { percent: 0, matched: [] }
  }

  // Raportăm față de câte skill-uri din profilul candidatului se regăsesc în anunț (plafonat la 100%)
  const denominator = Math.min(normalizedSkills.length, 6)
  const percent = Math.min(100, Math.round((matched.length / denominator) * 100))

  return { percent, matched }
}