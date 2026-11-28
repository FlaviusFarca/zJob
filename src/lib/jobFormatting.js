const EXPERIENCE_KEYS = {
  'fara experienta': 'jobBoard.no_experience',
  entry: 'jobBoard.entry',
  mid: 'jobBoard.mid',
  senior: 'jobBoard.senior',
  executiv: 'jobBoard.executive',
}

export function getLocaleTag(i18n) {
  return i18n?.resolvedLanguage?.startsWith('en') ? 'en-GB' : 'ro-RO'
}

export function formatShortDate(dateString, locale = 'ro-RO') {
  if (!dateString) return ''
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatWorkMode(job, t) {
  const isRemote =
    job?.work_mode === 'remote' ||
    (job?.work_mode !== 'hybrid' && job?.work_mode !== 'on-site' && Boolean(job?.is_remote))

  const label =
    job?.work_mode === 'hybrid'
      ? t('jobBoard.hybrid')
      : isRemote
        ? t('jobBoard.remote')
        : t('jobBoard.on_site')

  return { isRemote, label }
}

export function formatJobLocation(job, t) {
  const { isRemote } = formatWorkMode(job, t)
  return (
    [job?.city, job?.country].filter(Boolean).join(', ') ||
    (isRemote ? t('jobBoard.anywhere') : t('jobBoard.location_unspecified'))
  )
}

export function formatExperienceLevel(level, t) {
  if (!level) return ''
  const key = EXPERIENCE_KEYS[level]
  if (key) return t(key)
  return level.charAt(0).toUpperCase() + level.slice(1)
}

export function formatJobType(jobType, t) {
  if (!jobType) return ''
  const fallback = jobType.charAt(0).toUpperCase() + jobType.slice(1)
  return t(`jobTypes.${jobType}`, { defaultValue: fallback })
}

export function formatJobSalary(job, locale, t) {
  if (!job) return ''
  const min = job.salary_min != null && job.salary_min !== '' ? Number(job.salary_min) : null
  const max = job.salary_max != null && job.salary_max !== '' ? Number(job.salary_max) : null

  if (min && max) {
    return `${min.toLocaleString(locale)} – ${max.toLocaleString(locale)} RON`
  }
  if (min) {
    return `${t('jobBoard.from')} ${min.toLocaleString(locale)} RON`
  }
  if (max) {
    return `${t('jobBoard.up_to')} ${max.toLocaleString(locale)} RON`
  }
  return ''
}

const BULLET_LINE_RE = /^\s*[-•*]\s+(.+)$/

/**
 * Parse plain-text job or company descriptions into structured headings,
 * bullet lists, and paragraphs without altering original text content.
 */
export function parseFormattedBlocks(text) {
  if (typeof text !== 'string') return []
  const normalized = text.replace(/\r\n/g, '\n').trim()
  if (!normalized) return []

  const lines = normalized.split('\n')
  const blocks = []
  let paragraphLines = []
  let listItems = []

  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      blocks.push({ type: 'paragraph', text: paragraphLines.join('\n') })
      paragraphLines = []
    }
  }

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: 'list', items: listItems })
      listItems = []
    }
  }

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) {
      flushParagraph()
      flushList()
      continue
    }

    const bulletMatch = rawLine.match(BULLET_LINE_RE)
    if (bulletMatch) {
      flushParagraph()
      listItems.push(bulletMatch[1].trim())
      continue
    }

    if (line.length <= 70 && line.endsWith(':')) {
      flushParagraph()
      flushList()
      blocks.push({ type: 'heading', text: line })
      continue
    }

    flushList()
    paragraphLines.push(line)
  }

  flushParagraph()
  flushList()

  return blocks
}
