export const CURRENT_YEAR = new Date().getFullYear()
export const LANGUAGE_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'Nativ']

export const COMMON_LANGUAGE_KEYS = [
  { key: 'english', fallback: 'English' },
  { key: 'romanian', fallback: 'Romanian' },
  { key: 'french', fallback: 'French' },
  { key: 'german', fallback: 'German' },
  { key: 'spanish', fallback: 'Spanish' },
  { key: 'italian', fallback: 'Italian' },
  { key: 'hungarian', fallback: 'Hungarian' },
  { key: 'dutch', fallback: 'Dutch' },
  { key: 'portuguese', fallback: 'Portuguese' },
]

export function getCommonLanguages(t) {
  return COMMON_LANGUAGE_KEYS.map((item) =>
    t ? t(`profile.common_languages.${item.key}`, { defaultValue: item.fallback }) : item.fallback
  )
}

export const SKILL_SUGGESTION_ITEMS = [
  { key: 'javascript', fallback: 'JavaScript' },
  { key: 'react', fallback: 'React' },
  { key: 'typescript', fallback: 'TypeScript' },
  { key: 'nodejs', fallback: 'Node.js' },
  { key: 'sql', fallback: 'SQL' },
  { key: 'python', fallback: 'Python' },
  { key: 'html_css', fallback: 'HTML/CSS' },
  { key: 'git', fallback: 'Git' },
  { key: 'excel', fallback: 'Excel' },
  { key: 'communication', fallback: 'Communication' },
  { key: 'project_management', fallback: 'Project management' },
  { key: 'data_analysis', fallback: 'Data analysis' },
  { key: 'b2b_sales', fallback: 'B2B sales' },
  { key: 'customer_support', fallback: 'Customer support' },
  { key: 'figma', fallback: 'Figma' },
]

export function getSkillSuggestions(t) {
  return SKILL_SUGGESTION_ITEMS.map((item) =>
    t ? t(`profile.skill_suggestions.${item.key}`, { defaultValue: item.fallback }) : item.fallback
  )
}

export const BIO_TEMPLATES = [
  {
    id: 'tech',
    label: 'IT / Dezvoltare',
    text: 'Dezvoltator orientat spre rezultate, cu experiență în construirea aplicațiilor web moderne și colaborarea în echipe agile. Îmi place să scriu cod curat și să rezolv probleme complexe de produs.',
  },
  {
    id: 'business',
    label: 'Business / Operațiuni',
    text: 'Profesionist organizat, cu atenție la detalii și abilități solide de comunicare și coordonare. Caut un rol în care să contribui la optimizarea proceselor și creșterea satisfacției clienților.',
  },
  {
    id: 'junior',
    label: 'Început de drum / Junior',
    text: 'Candidat motivat, dornic să învețe rapid și să aplice cunoștințele dobândite în proiecte reale. Mă adaptez ușor în echipe dinamice și tratez fiecare sarcină cu responsabilitate.',
  },
]

export function normalizeLanguageLevel(level) {
  const legacyLevels = {
    Incepator: 'A1',
    'Începător': 'A1',
    Mediu: 'B1',
    Avansat: 'C1',
    Fluent: 'C2',
  }
  const normalized = legacyLevels[level] || level
  return LANGUAGE_LEVELS.includes(normalized) ? normalized : 'A1'
}

export function isValidYear(value, maxYear = CURRENT_YEAR + 10) {
  if (value === '' || value === null || value === undefined) return true
  return /^\d{4}$/.test(String(value)) && Number(value) >= 1900 && Number(value) <= maxYear
}

export function isValidMonth(value) {
  if (!value) return true
  const match = /^(\d{4})-(\d{2})$/.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  return year >= 1900 && year <= CURRENT_YEAR + 10 && month >= 1 && month <= 12
}

export function toSafeHttpUrl(value) {
  const trimmed = typeof value === 'string' ? value.trim() : ''
  if (!trimmed) return null
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:/i.test(trimmed)) {
    return null
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(candidate)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return candidate
  } catch {
    return null
  }
}

export function normalizeUrl(value) {
  return toSafeHttpUrl(value) || ''
}

export function isValidOptionalUrl(value) {
  if (!value?.trim()) return true
  return toSafeHttpUrl(value) !== null
}

export function formatMonth(value, language = 'ro') {
  if (!value) return ''
  const [year, month] = value.split('-').map(Number)
  return new Date(year, month - 1, 1).toLocaleDateString(
    language === 'en' ? 'en-GB' : 'ro-RO',
    { month: 'long', year: 'numeric' }
  )
}

export function capitalizeName(value) {
  return value
    .trim()
    .toLocaleLowerCase('ro-RO')
    .replace(/(^|[\s-])([\p{L}])/gu, (_, separator, letter) => `${separator}${letter.toLocaleUpperCase('ro-RO')}`)
}

export function moveArrayItem(list, index, direction) {
  const targetIndex = index + direction
  if (targetIndex < 0 || targetIndex >= list.length) return list
  const next = [...list]
  const [moved] = next.splice(index, 1)
  next.splice(targetIndex, 0, moved)
  return next
}

export function calculateProfileCompleteness(data, t) {
  let score = 0
  const missingSteps = []

  if (data.firstName?.trim() && data.lastName?.trim()) {
    score += 10
  } else {
    missingSteps.push({
      key: 'name',
      points: 10,
      section: 'personal',
      label: t('profile.completeness.name', { defaultValue: 'Adaugă numele și prenumele' }),
    })
  }

  if (data.city?.trim() && data.availability) {
    score += 10
  } else {
    missingSteps.push({
      key: 'location',
      points: 10,
      section: 'personal',
      label: t('profile.completeness.location', { defaultValue: 'Completează orașul și disponibilitatea' }),
    })
  }

  if ((data.aboutMe?.trim().length || 0) >= 50) {
    score += 20
  } else {
    missingSteps.push({
      key: 'about',
      points: 20,
      section: 'personal',
      label: t('profile.completeness.about', { defaultValue: 'Scrie o descriere „Despre mine” (min. 50 caractere)' }),
    })
  }

  const validWork = (data.workExperience || []).filter((item) => item?.role?.trim() || item?.company?.trim())
  const validEducation = (data.education || []).filter((item) => item?.school?.trim() || item?.degree?.trim())
  const validLanguages = (data.languages || []).filter((item) => item?.language?.trim())
  const validCertifications = (data.certifications || []).filter((item) => item?.name?.trim())
  const validProjects = (data.projects || []).filter((item) => item?.title?.trim())

  if (validWork.length > 0 || data.noExperience) {
    score += 20
  } else {
    missingSteps.push({
      key: 'experience',
      points: 20,
      section: 'experience',
      label: t('profile.completeness.experience', { defaultValue: 'Adaugă experiența profesională' }),
    })
  }

  if (validEducation.length > 0) {
    score += 10
  } else {
    missingSteps.push({
      key: 'education',
      points: 10,
      section: 'education',
      label: t('profile.completeness.education', { defaultValue: 'Adaugă studiile sau formarea' }),
    })
  }

  if (data.skills.length >= 3) {
    score += 15
  } else {
    missingSteps.push({
      key: 'skills',
      points: 15,
      section: 'skills',
      label: t('profile.completeness.skills', { defaultValue: 'Adaugă cel puțin 3 abilități' }),
    })
  }

  if (validLanguages.length > 0) {
    score += 5
  } else {
    missingSteps.push({
      key: 'languages',
      points: 5,
      section: 'skills',
      label: t('profile.completeness.languages', { defaultValue: 'Menționează limbile cunoscute' }),
    })
  }

  const hasExtras =
    validCertifications.length > 0 ||
    validProjects.length > 0 ||
    Boolean(data.linkedinUrl?.trim() || data.githubUrl?.trim() || data.portfolioUrl?.trim())

  if (hasExtras) {
    score += 10
  } else {
    missingSteps.push({
      key: 'extras',
      points: 10,
      section: 'projects',
      label: t('profile.completeness.extras', { defaultValue: 'Adaugă un proiect, o certificare sau LinkedIn' }),
    })
  }

  return { score, missingSteps }
}

export const EDUCATION_LEVELS = [
  { value: 'liceu', rank: 1, key: 'profile.edu_level_highschool', fallback: 'Liceu' },
  { value: 'postliceala', rank: 2, key: 'profile.edu_level_postsecondary', fallback: 'Școală postliceală / Profesională' },
  { value: 'licenta', rank: 3, key: 'profile.edu_level_bachelor', fallback: 'Licență' },
  { value: 'master', rank: 4, key: 'profile.edu_level_master', fallback: 'Master' },
  { value: 'doctorat', rank: 5, key: 'profile.edu_level_phd', fallback: 'Doctorat' },
  { value: 'curs', rank: 0, key: 'profile.edu_level_course', fallback: 'Curs / Specializare' },
]

export function getEducationRank(level) {
  return EDUCATION_LEVELS.find((item) => item.value === level)?.rank ?? 0
}

export function getEducationLevelLabel(level, t) {
  const found = EDUCATION_LEVELS.find((item) => item.value === level)
  if (!found) return ''
  return t ? t(found.key, { defaultValue: found.fallback }) : found.fallback
}

export function getHighestEducation(educationList = []) {
  if (!Array.isArray(educationList) || educationList.length === 0) return null
  return educationList.reduce((best, current) => {
    const currentRank = getEducationRank(current?.level)
    const bestRank = best ? getEducationRank(best?.level) : -1
    return currentRank > bestRank ? current : best
  }, null)
}

export function getCandidateMaxEducationRank(educationList = []) {
  if (!Array.isArray(educationList) || educationList.length === 0) return 0
  return Math.max(...educationList.map((item) => getEducationRank(item?.level)))
}


export function calculateProfileScore(profile = {}) {
  const t = (_key, opts = {}) => opts.defaultValue || ''
  const data = {
    firstName: profile.first_name || '',
    lastName: profile.last_name || '',
    city: profile.city || '',
    availability: profile.availability || '',
    aboutMe: profile.about_me || '',
    workExperience: Array.isArray(profile.work_experience) ? profile.work_experience : [],
    noExperience: Boolean(profile.no_experience),
    education: Array.isArray(profile.education) ? profile.education : [],
    skills: Array.isArray(profile.skills) ? profile.skills : [],
    languages: Array.isArray(profile.languages) ? profile.languages : [],
    certifications: Array.isArray(profile.certifications) ? profile.certifications : [],
    projects: Array.isArray(profile.projects) ? profile.projects : [],
    linkedinUrl: profile.linkedin_url || '',
    githubUrl: profile.github_url || '',
    portfolioUrl: profile.portfolio_url || '',
  }
  return calculateProfileCompleteness(data, t).score
}
