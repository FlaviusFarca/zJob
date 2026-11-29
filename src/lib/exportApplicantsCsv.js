const STATUS_TO_EN = {
  noua: 'New',
  new: 'New',
  vizualizata: 'Viewed',
  viewed: 'Viewed',
  interviu: 'Interview',
  interview: 'Interview',
  acceptata: 'Accepted',
  accepted: 'Accepted',
  respinsa: 'Rejected',
  rejected: 'Rejected',
}

const EXPERIENCE_TO_EN = {
  no_experience: 'No experience',
  'fara experienta': 'No experience',
  'fără experiență': 'No experience',
  entry: 'Entry level (0-1 yrs)',
  junior: 'Junior (1-2 yrs)',
  mid: 'Mid-level (2-5 yrs)',
  senior: 'Senior (5+ yrs)',
  lead: 'Lead / Principal',
}

const AVAILABILITY_TO_EN = {
  immediately: 'Available immediately',
  'disponibil imediat': 'Available immediately',
  imediat: 'Available immediately',
  '2_weeks': '2 weeks notice',
  '2 saptamani': '2 weeks notice',
  '2_saptamani': '2 weeks notice',
  '1_month': '1 month notice',
  '1 luna': '1 month notice',
  '30_zile': '30 days notice',
  flexible: 'Flexible',
  flexibil: 'Flexible',
  explorez: 'Open to offers',
}

function translateValue(val, map) {
  if (!val) return ''
  const key = String(val).trim().toLowerCase()
  return map[key] || String(val)
}

function escapeCsvCell(value) {
  let str = value == null ? '' : String(value)
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  if (/^[\t\r ]*[=+\-@]/.test(str)) {
    str = `'${str}`
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function exportApplicantsToCsv(applications, jobTitle = 'job') {
  const headers = [
    'Candidate Name',
    'Profile Visibility',
    'Status',
    'ATS Match (%)',
    'Experience Level',
    'City',
    'Country',
    'Availability',
    'Phone',
    'Skills',
    'LinkedIn',
    'GitHub',
    'Portfolio',
    'Applied At',
    'Internal Notes',
  ]

  const rows = applications.map((app) => {
    const cand = app.profiles || {}
    const isPublic = Boolean(cand.is_public)
    const fullName =
      [cand.first_name, cand.last_name].filter(Boolean).join(' ') || cand.username || 'Candidate'
    const skills = Array.isArray(cand.skills) ? cand.skills.join('; ') : ''

    return [
      fullName,
      isPublic ? 'Public' : 'Private',
      translateValue(app.status, STATUS_TO_EN),
      app._match?.percent ?? 0,
      translateValue(app._expKey || cand.experience_level, EXPERIENCE_TO_EN),
      cand.city || '',
      cand.country || '',
      translateValue(cand.availability, AVAILABILITY_TO_EN),
      isPublic ? cand.phone || '' : '',
      skills,
      isPublic ? cand.linkedin_url || '' : '',
      isPublic ? cand.github_url || '' : '',
      isPublic ? cand.portfolio_url || '' : '',
      app.created_at ? new Date(app.created_at).toISOString().slice(0, 16).replace('T', ' ') : '',
      app.employer_notes || '',
    ]
      .map(escapeCsvCell)
      .join(',')
  })

  const csvContent = `\uFEFF${headers.join(',')}\n${rows.join('\n')}`
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)

  const slug =
    jobTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'applicants'

  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', `${slug}-candidates-${new Date().toISOString().slice(0, 10)}.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}