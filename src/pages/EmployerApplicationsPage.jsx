import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../lib/AuthProvider'
import { useTranslation } from 'react-i18next'
import { getEducationLevelLabel } from '../lib/profileHelpers'
import { calculateJobSkillMatch } from '../lib/skillMatch'
import { exportApplicantsToCsv } from '../lib/exportApplicantsCsv'
import EducationFilterDropdown, { matchesSelectedEducation } from '../components/EducationFilterDropdown'
import { toSafeHttpUrl } from '../lib/profileHelpers'
import './employer.css'

const DECISION_STAGES = ['interviu', 'acceptata', 'respinsa']
const ALL_STAGES = ['noua', 'vizualizata', 'interviu', 'acceptata', 'respinsa']

const STATUS_BADGE_STYLES = {
  vizualizata: { bg: '#f3f4f6', color: '#374151', border: '#d1d5db' },
  interviu: { bg: '#fef3c7', color: '#b45309', border: '#fde68a' },
  acceptata: { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
  respinsa: { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
  expirata: { bg: '#f9fafb', color: '#6b7280', border: '#e5e7eb' },
}

function parseYearMonth(ym) {
  if (!ym || typeof ym !== 'string') return null
  const [y, m] = ym.split('-').map(Number)
  if (!y) return null
  return new Date(y, (m || 1) - 1, 1)
}

function resolveCandidateExperience(cand) {
  if (cand?.experience_level) {
    return cand.experience_level.toLowerCase()
  }
  const expList = Array.isArray(cand?.work_experience) ? cand.work_experience : []
  if (expList.length === 0) return 'fara experienta'

  let totalMonths = 0
  const now = new Date()

  expList.forEach((item) => {
    const start = parseYearMonth(item.start_date)
    if (!start) {
      totalMonths += 12
      return
    }
    const end =
      item.is_current || !item.end_date
        ? now
        : parseYearMonth(item.end_date) || now
    const diff = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth())
    totalMonths += Math.max(1, diff)
  })

  if (totalMonths <= 0) return 'fara experienta'
  if (totalMonths <= 24) return 'entry'
  if (totalMonths <= 60) return 'mid'
  return 'senior'
}

const EXP_RANK = {
  'fara experienta': 0,
  entry: 1,
  mid: 2,
  senior: 3,
  executiv: 4,
}

export default function EmployerApplicationsPage() {
  const { jobId } = useParams()
  const { profile } = useAuth()
  const { t, i18n } = useTranslation()

  const [job, setJob] = useState(null)
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filtre ATS
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [minMatchFilter, setMinMatchFilter] = useState(0)
  const [experienceFilter, setExperienceFilter] = useState('all')
  const [educationFilters, setEducationFilters] = useState([])
  const [availabilityFilter, setAvailabilityFilter] = useState('all')
  const [languageFilter, setLanguageFilter] = useState('all')
  const [cityFilter, setCityFilter] = useState('all')
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
  const [onlyWithLinks, setOnlyWithLinks] = useState(false)
  const [onlyWithCoverLetter, setOnlyWithCoverLetter] = useState(false)
  const [sortBy, setSortBy] = useState('match_desc')

  // Carduri expandate & ascunse local (fallback)
  const [expandedIds, setExpandedIds] = useState(new Set())
  const [localDismissedIds, setLocalDismissedIds] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(`zjob:dismissed_apps:${jobId}`) || '[]'))
    } catch {
      return new Set()
    }
  })

  // Note interne echipă
  const [notesDrafts, setNotesDrafts] = useState({})
  const [savingNotesId, setSavingNotesId] = useState(null)
  const [savedNotesId, setSavedNotesId] = useState(null)
  const [rejectionDraftFor, setRejectionDraftFor] = useState(null)
  const [rejectionReason, setRejectionReason] = useState('')

  useEffect(() => {
    if (!jobId || !profile?.id) return
    let mounted = true

    async function loadData() {
      setLoading(true)
      setError('')

      const [jobRes, appsRes] = await Promise.all([
        supabase
          .from('jobs')
          .select('id, title, description, responsibilities, requirements, city, country, work_mode, companies ( name )')
          .eq('id', jobId)
          .single(),
        supabase
          .from('applications')
          .select(`
            *,
            profiles (
              id, first_name, last_name, username, city, country, phone,
              availability, about_me, skills, work_experience, education,
              experience_level, languages, linkedin_url, github_url, portfolio_url, is_public
            )
          `)
          .eq('job_id', jobId)
          .order('created_at', { ascending: false }),
      ])

      if (!mounted) return

      if (jobRes.error) setError(jobRes.error.message)
      else setJob(jobRes.data)

      if (appsRes.error) {
        setError(appsRes.error.message)
      } else {
        const list = (appsRes.data || []).filter((a) => !a.is_dismissed)
        setApplications(list)
        const initialNotes = {}
        list.forEach((app) => {
          initialNotes[app.id] = app.employer_notes || ''
        })
        setNotesDrafts(initialNotes)
      }

      setLoading(false)
    }

    loadData()
    return () => { mounted = false }
  }, [jobId, profile?.id])

  // Îmbogățim fiecare aplicare cu scorul ATS și nivelul de experiență
  const enrichedApplications = useMemo(() => {
    return applications
      .filter((app) => !app.is_dismissed && !localDismissedIds.has(app.id))
      .map((app) => {
        const cand = app.profiles || {}
        const match = calculateJobSkillMatch(cand.skills, job)
        const expKey = resolveCandidateExperience(cand)
        return {
          ...app,
          _match: match,
          _expKey: expKey,
        }
      })
  }, [applications, job, localDismissedIds])

  // Statistici ATS agregate
  const atsStats = useMemo(() => {
    const total = enrichedApplications.length
    const counts = { all: total, noua: 0, vizualizata: 0, interviu: 0, acceptata: 0, respinsa: 0 }
    let matchSum = 0
    let strongMatches = 0

    enrichedApplications.forEach((app) => {
      if (counts[app.status] !== undefined) counts[app.status] += 1
      matchSum += app._match.percent
      if (app._match.percent >= 70) strongMatches += 1
    })

    const reviewedCount = total - counts.noua
    const reviewedPercent = total > 0 ? Math.round((reviewedCount / total) * 100) : 0
    const avgMatch = total > 0 ? Math.round(matchSum / total) : 0
    const shortlisted = counts.interviu + counts.acceptata
    const shortlistRate = total > 0 ? Math.round((shortlisted / total) * 100) : 0

    return {
      total,
      counts,
      reviewedCount,
      reviewedPercent,
      avgMatch,
      strongMatches,
      shortlisted,
      shortlistRate,
    }
  }, [enrichedApplications])

  // Opțiuni dinamice pentru filtrele de oraș și limbi străine din aplicanții reali
  const dynamicFilterOptions = useMemo(() => {
    const cities = new Set()
    const langs = new Set()

    enrichedApplications.forEach((app) => {
      const cand = app.profiles || {}
      if (cand.city && cand.city.trim()) cities.add(cand.city.trim())
      if (Array.isArray(cand.languages)) {
        cand.languages.forEach((l) => {
          if (l?.language && l.language.trim()) langs.add(l.language.trim())
        })
      }
    })

    return {
      cities: Array.from(cities).sort(),
      languages: Array.from(langs).sort(),
    }
  }, [enrichedApplications])

  // Aplicare filtre + sortare ATS
  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()

    const list = enrichedApplications.filter((app) => {
      if (statusFilter !== 'all' && app.status !== statusFilter) return false
      if (minMatchFilter > 0 && app._match.percent < minMatchFilter) return false
      if (experienceFilter !== 'all' && app._expKey !== experienceFilter) return false

      const cand = app.profiles || {}

      if (availabilityFilter !== 'all' && cand.availability !== availabilityFilter) return false
      if (cityFilter !== 'all' && (cand.city || '').trim() !== cityFilter) return false

      if (languageFilter !== 'all') {
        const hasLang =
          Array.isArray(cand.languages) &&
          cand.languages.some((l) => (l?.language || '').trim() === languageFilter)
        if (!hasLang) return false
      }

      if (educationFilters.length > 0) {
        const eduList = Array.isArray(cand.education) ? cand.education : []
        if (!matchesSelectedEducation(eduList, educationFilters)) return false
      }

      if (onlyWithLinks && !cand.linkedin_url && !cand.github_url && !cand.portfolio_url) {
        return false
      }

      if (onlyWithCoverLetter && !(app.cover_letter || '').trim()) {
        return false
      }

      if (q) {
        const name = `${cand.first_name || ''} ${cand.last_name || ''}`.toLowerCase()
        const skills = Array.isArray(cand.skills) ? cand.skills.join(' ').toLowerCase() : ''
        const city = (cand.city || '').toLowerCase()
        const bio = (cand.about_me || '').toLowerCase()
        const expText = Array.isArray(cand.work_experience)
          ? cand.work_experience.map((w) => `${w.role || ''} ${w.company || ''}`).join(' ').toLowerCase()
          : ''
        if (
          !name.includes(q) &&
          !skills.includes(q) &&
          !city.includes(q) &&
          !bio.includes(q) &&
          !expText.includes(q)
        ) {
          return false
        }
      }

      return true
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'match_desc') {
        return b._match.percent - a._match.percent || new Date(b.created_at) - new Date(a.created_at)
      }
      if (sortBy === 'exp_desc') {
        return (EXP_RANK[b._expKey] ?? 0) - (EXP_RANK[a._expKey] ?? 0) || b._match.percent - a._match.percent
      }
      if (sortBy === 'oldest') {
        return new Date(a.created_at) - new Date(b.created_at)
      }
      return new Date(b.created_at) - new Date(a.created_at)
    })
  }, [
    enrichedApplications,
    statusFilter,
    minMatchFilter,
    experienceFilter,
    educationFilters,
    availabilityFilter,
    languageFilter,
    cityFilter,
    onlyWithLinks,
    onlyWithCoverLetter,
    searchQuery,
    sortBy,
  ])

  const activeAdvancedFiltersCount =
    Number(minMatchFilter > 0) +
    Number(experienceFilter !== 'all') +
    Number(educationFilters.length > 0) +
    Number(availabilityFilter !== 'all') +
    Number(languageFilter !== 'all') +
    Number(cityFilter !== 'all') +
    Number(onlyWithLinks) +
    Number(onlyWithCoverLetter) +
    Number(Boolean(searchQuery.trim()))

  const resetAllFilters = () => {
    setStatusFilter('all')
    setSearchQuery('')
    setMinMatchFilter(0)
    setExperienceFilter('all')
    setEducationFilters([])
    setAvailabilityFilter('all')
    setLanguageFilter('all')
    setCityFilter('all')
    setOnlyWithLinks(false)
    setOnlyWithCoverLetter(false)
  }

  const handleUpdateStatus = async (appId, nextStatus, extra = {}) => {
    const prevApp = applications.find((a) => a.id === appId)
    setApplications((prev) =>
      prev.map((a) => (a.id === appId ? { ...a, status: nextStatus, ...extra } : a))
    )
    const { error: updErr } = await supabase
      .from('applications')
      .update({ status: nextStatus, ...extra })
      .eq('id', appId)

    if (updErr) {
      if (prevApp) {
        setApplications((prev) => prev.map((a) => (a.id === appId ? prevApp : a)))
      }
      setError(updErr.message)
    }
  }

  const handleRejectionConfirm = async (appId) => {
    await handleUpdateStatus(appId, 'respinsa', { rejection_reason: rejectionReason || null })
    setRejectionDraftFor(null)
    setRejectionReason('')
  }

  // Click pe "See more": deschide profilul și setează automat statusul 'vizualizata' dacă era 'noua'
  const handleToggleExpand = async (app) => {
    const willExpand = !expandedIds.has(app.id)

    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (willExpand) next.add(app.id)
      else next.delete(app.id)
      return next
    })

    if (willExpand && app.status === 'noua') {
      await handleUpdateStatus(app.id, 'vizualizata')
    }
  }

  // Buton X în dreapta-sus: disponibil doar dacă statusul este 'acceptata' sau 'respinsa'
  const handleDismissCard = async (app) => {
    const isResolved = app.status === 'acceptata' || app.status === 'respinsa'
    if (!isResolved) return

    setLocalDismissedIds((prev) => {
      const next = new Set(prev)
      next.add(app.id)
      try {
        localStorage.setItem(`zjob:dismissed_apps:${jobId}`, JSON.stringify(Array.from(next)))
      } catch {
        // ignore storage error
      }
      return next
    })

    setApplications((prev) => prev.map((a) => (a.id === app.id ? { ...a, is_dismissed: true } : a)))

    // Încercăm persistarea și în Supabase (ignorăm eroarea dacă coloana opțională nu a fost adăugată încă)
    await supabase
      .from('applications')
      .update({ is_dismissed: true })
      .eq('id', app.id)
  }

  const handleSaveNotes = async (appId) => {
    const text = (notesDrafts[appId] || '').trim()
    setSavingNotesId(appId)
    setSavedNotesId(null)

    const { error: updErr } = await supabase
      .from('applications')
      .update({ employer_notes: text || null })
      .eq('id', appId)

    setSavingNotesId(null)
    if (updErr) {
      setError(updErr.message)
    } else {
      setApplications((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, employer_notes: text || null } : a))
      )
      setSavedNotesId(appId)
      setTimeout(() => setSavedNotesId((cur) => (cur === appId ? null : cur)), 2200)
    }
  }

  const formatAppliedDate = (iso) => {
    if (!iso) return ''
    try {
      return new Intl.DateTimeFormat(i18n.resolvedLanguage?.startsWith('ro') ? 'ro-RO' : 'en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso))
    } catch {
      return iso
    }
  }

  const experienceLabel = (expKey) => {
    const map = {
      'fara experienta': t('jobBoard.no_experience', { defaultValue: 'No experience' }),
      entry: t('jobBoard.entry', { defaultValue: 'Entry-level' }),
      mid: t('jobBoard.mid', { defaultValue: 'Mid-level' }),
      senior: t('jobBoard.senior', { defaultValue: 'Senior' }),
      executiv: t('jobBoard.executive', { defaultValue: 'Executive' }),
    }
    return map[expKey] || expKey
  }

  const availabilityLabel = (val) => {
    const map = {
      imediat: t('profile.avail_immediate', { defaultValue: 'Available immediately' }),
      '2_saptamani': t('profile.avail_2_weeks', { defaultValue: '2 weeks notice' }),
      '30_zile': t('profile.avail_30_days', { defaultValue: '30 days notice' }),
      explorez: t('profile.avail_exploring', { defaultValue: 'Open to offers' }),
    }
    return map[val] || val
  }

  if (loading) {
    return (
      <div style={{ maxWidth: '1240px', margin: '0 auto', padding: '48px 24px', textAlign: 'center', color: '#6b7280', fontSize: '0.9rem' }}>
        {t('triage.loading', { defaultValue: 'Loading applications...' })}
      </div>
    )
  }

  return (
    <div style={{ maxWidth: '1240px', margin: '0 auto', padding: '24px 24px 72px' }}>
      {/* Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '20px' }}>
        <div>
          <Link to="/jobs" style={{ fontSize: '0.85rem', color: '#6b7280', textDecoration: 'none', display: 'inline-block', marginBottom: '6px' }}>
            ← {t('triage.back_to_jobs', { defaultValue: 'Back to listings' })}
          </Link>
          <h1 style={{ fontSize: '1.35rem', fontWeight: 700, color: '#111827', margin: 0 }}>
            {job?.title || t('employerApplications.page_title', { defaultValue: 'Job applications' })}
          </h1>
          <p style={{ fontSize: '0.85rem', color: '#6b7280', marginTop: '4px' }}>
            {[job?.companies?.name, [job?.city, job?.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}
            {job ? ' · ' : ''}
            <span style={{ fontWeight: 600, color: '#047857' }}>
              {applications.length === 1 ? '1 applicant' : `${applications.length} applicants`}
            </span>
          </p>
        </div>

        {job && (
          <Link
            to={`/dashboard/jobs/${job.id}/edit`}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: '1px solid #d1d5db',
              backgroundColor: '#ffffff',
              color: '#111827',
              fontSize: '0.835rem',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            {t('employerApplications.edit_job', { defaultValue: 'Edit job' })}
          </Link>
        )}
      </div>

      {/* Statistici ATS despre aplicanți — bară unitară cu separatori de 1px */}
      <section
        className="emp-kpi-strip emp-kpi-strip--4"
        aria-label={t('ats.stats_section', { defaultValue: 'Applicant statistics' })}
      >
        <div className="emp-kpi-strip__item">
          <div className="emp-kpi-strip__top">
            <span className="emp-kpi-strip__label">{t('ats.stat_total', { defaultValue: 'Total candidates' })}</span>
          </div>
          <div className="emp-kpi-strip__bottom">
            <span className="emp-kpi-strip__value">{atsStats.total}</span>
            <span className="emp-kpi-strip__sub">
              {t('ats.stat_new_breakdown', {
                unreviewed: atsStats.counts.noua,
                defaultValue: `${atsStats.counts.noua} unreviewed`,
              })}
            </span>
          </div>
        </div>

        <div className="emp-kpi-strip__item">
          <div className="emp-kpi-strip__top">
            <span className="emp-kpi-strip__label">{t('ats.stat_reviewed_rate', { defaultValue: 'Screening progress' })}</span>
          </div>
          <div className="emp-kpi-strip__bottom">
            <span className="emp-kpi-strip__value">{atsStats.reviewedPercent}%</span>
            <span className="emp-kpi-strip__sub">
              {t('ats.stat_reviewed_sub', {
                reviewed: atsStats.reviewedCount,
                total: atsStats.total,
                defaultValue: `${atsStats.reviewedCount} of ${atsStats.total} reviewed`,
              })}
            </span>
          </div>
        </div>

        <div className="emp-kpi-strip__item">
          <div className="emp-kpi-strip__top">
            <span className="emp-kpi-strip__label">{t('ats.stat_avg_match', { defaultValue: 'Avg. ATS skill match' })}</span>
          </div>
          <div className="emp-kpi-strip__bottom">
            <span className="emp-kpi-strip__value">{atsStats.avgMatch}%</span>
            <span className="emp-kpi-strip__sub">
              {t('ats.stat_strong_matches', {
                count: atsStats.strongMatches,
                defaultValue: `${atsStats.strongMatches} strong matches (≥70%)`,
              })}
            </span>
          </div>
        </div>

        <div className="emp-kpi-strip__item">
          <div className="emp-kpi-strip__top">
            <span className="emp-kpi-strip__label">{t('ats.stat_shortlisted', { defaultValue: 'Shortlisted pipeline' })}</span>
          </div>
          <div className="emp-kpi-strip__bottom">
            <span className="emp-kpi-strip__value">{atsStats.shortlisted}</span>
            <span className="emp-kpi-strip__sub">
              {t('ats.stat_shortlisted_sub', {
                interview: atsStats.counts.interviu,
                accepted: atsStats.counts.acceptata,
                defaultValue: `${atsStats.counts.interviu} interview · ${atsStats.counts.acceptata} accepted`,
              })}
            </span>
          </div>
        </div>
      </section>

      {error && (
        <div role="alert" style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '12px 16px', borderRadius: '8px', fontSize: '0.875rem', marginBottom: '16px' }}>
          {error}
        </div>
      )}

      {/* Bară extinsă de filtre ATS */}
      <section
        aria-label={t('ats.filters_section', { defaultValue: 'Applicant filters' })}
        style={{
          backgroundColor: '#ffffff',
          border: '1px solid #e5e7eb',
          borderRadius: '10px',
          padding: '14px 16px',
          marginBottom: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        {/* Rând 1: Tab-uri etapă + Sortare */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
            {['all', ...ALL_STAGES].map((st) => {
              const active = statusFilter === st
              const label =
                st === 'all'
                  ? t('triage.filter_all', { defaultValue: 'All' })
                  : t(`triage.status_${st}`, { defaultValue: st })
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '7px',
                    border: active ? '1px solid #059669' : '1px solid #e5e7eb',
                    backgroundColor: active ? '#059669' : '#f9fafb',
                    color: active ? '#ffffff' : '#374151',
                    fontSize: '0.79rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {label} ({atsStats.counts[st] ?? 0})
                </button>
              )
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {activeAdvancedFiltersCount > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#059669',
                  fontSize: '0.79rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {t('jobBoard.reset_filters', { defaultValue: 'Reset filters' })} ({activeAdvancedFiltersCount})
              </button>
            )}

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label={t('jobBoard.sort_by', { defaultValue: 'Sort by' })}
              style={compactSelectStyle}
            >
              <option value="match_desc">{t('ats.sort_match', { defaultValue: 'Sort: Best ATS match' })}</option>
              <option value="newest">{t('employerApplications.sort_newest', { defaultValue: 'Sort: Newest first' })}</option>
              <option value="exp_desc">{t('ats.sort_experience', { defaultValue: 'Sort: Highest experience' })}</option>
              <option value="oldest">{t('employerApplications.sort_oldest', { defaultValue: 'Sort: Oldest first' })}</option>
            </select>

            <button
              type="button"
              disabled={filteredApplications.length === 0}
              onClick={() => exportApplicantsToCsv(filteredApplications, job?.title)}
              style={compactSelectStyle}
            >
              ↓ Export CSV ({filteredApplications.length})
            </button>

            <button
              type="button"
              aria-expanded={showAdvancedFilters}
              onClick={() => setShowAdvancedFilters((v) => !v)}
              style={{
                ...compactSelectStyle,
                borderColor: showAdvancedFilters ? '#059669' : '#d1d5db',
                backgroundColor: showAdvancedFilters ? '#ecfdf5' : '#ffffff',
                color: showAdvancedFilters ? '#047857' : '#374151',
                fontWeight: 600,
              }}
            >
              {t('ats.filters_btn', { defaultValue: 'Filters' })}
              {(() => {
                const activeCount =
                  (minMatchFilter > 0 ? 1 : 0) +
                  (experienceFilter !== 'all' ? 1 : 0) +
                  (educationFilters.length > 0 ? 1 : 0) +
                  (availabilityFilter !== 'all' ? 1 : 0) +
                  (languageFilter !== 'all' ? 1 : 0) +
                  (cityFilter !== 'all' ? 1 : 0) +
                  (onlyWithLinks ? 1 : 0) +
                  (onlyWithCoverLetter ? 1 : 0)
                return activeCount > 0 ? ` (${activeCount})` : ''
              })()}
            </button>
          </div>
        </div>

        {/* Rând 2 compact: Căutare permanentă */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('employerApplications.search_placeholder', { defaultValue: 'Search name, skill, role...' })}
            style={{
              flex: '1 1 260px',
              height: '36px',
              padding: '6px 12px',
              borderRadius: '8px',
              border: '1px solid #d1d5db',
              fontSize: '0.84rem',
            }}
          />
        </div>

        {/* Filtre secundare (progressive disclosure) */}
        {showAdvancedFilters && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '10px', borderTop: '1px solid #f1f5f9' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '8px', alignItems: 'center' }}>

          <select
            value={minMatchFilter}
            onChange={(e) => setMinMatchFilter(Number(e.target.value))}
            aria-label={t('ats.filter_match', { defaultValue: 'ATS skill match' })}
            style={compactSelectStyle}
          >
            <option value={0}>{t('ats.match_any', { defaultValue: 'ATS Match: Any' })}</option>
            <option value={25}>{t('ats.match_min', { percent: 25, defaultValue: 'Match ≥ 25%' })}</option>
            <option value={50}>{t('ats.match_min', { percent: 50, defaultValue: 'Match ≥ 50%' })}</option>
            <option value={75}>{t('ats.match_min', { percent: 75, defaultValue: 'Match ≥ 75%' })}</option>
          </select>

          <select
            value={experienceFilter}
            onChange={(e) => setExperienceFilter(e.target.value)}
            aria-label={t('employerApplications.experience_filter', { defaultValue: 'Experience level' })}
            style={compactSelectStyle}
          >
            <option value="all">{t('employerApplications.exp_any', { defaultValue: 'Experience: Any' })}</option>
            <option value="fara experienta">{t('jobBoard.no_experience', { defaultValue: 'No experience' })}</option>
            <option value="entry">{t('jobBoard.entry', { defaultValue: 'Entry-level' })}</option>
            <option value="mid">{t('jobBoard.mid', { defaultValue: 'Mid-level' })}</option>
            <option value="senior">{t('jobBoard.senior', { defaultValue: 'Senior' })}</option>
          </select>

          <EducationFilterDropdown selected={educationFilters} onChange={setEducationFilters} />

          <select
            value={availabilityFilter}
            onChange={(e) => setAvailabilityFilter(e.target.value)}
            aria-label={t('ats.filter_availability', { defaultValue: 'Availability' })}
            style={compactSelectStyle}
          >
            <option value="all">{t('ats.avail_any', { defaultValue: 'Availability: Any' })}</option>
            <option value="imediat">{t('profile.avail_immediate', { defaultValue: 'Immediate' })}</option>
            <option value="2_saptamani">{t('profile.avail_2_weeks', { defaultValue: '2 weeks notice' })}</option>
            <option value="30_zile">{t('profile.avail_30_days', { defaultValue: '30 days notice' })}</option>
            <option value="explorez">{t('profile.avail_exploring', { defaultValue: 'Open to offers' })}</option>
          </select>

          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            aria-label={t('ats.filter_language', { defaultValue: 'Language' })}
            style={compactSelectStyle}
          >
            <option value="all">{t('ats.lang_any', { defaultValue: 'Language: Any' })}</option>
            {dynamicFilterOptions.languages.map((lang) => (
              <option key={lang} value={lang}>{lang}</option>
            ))}
          </select>

          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            aria-label={t('ats.filter_city', { defaultValue: 'City' })}
            style={compactSelectStyle}
          >
            <option value="all">{t('ats.city_any', { defaultValue: 'City: Any' })}</option>
            {dynamicFilterOptions.cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {/* Rând 3: Filtre rapide booleene ATS */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '18px', fontSize: '0.8rem', color: '#374151' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <input
              type="checkbox"
              checked={onlyWithLinks}
              onChange={(e) => setOnlyWithLinks(e.target.checked)}
            />
            <span>{t('ats.filter_has_links', { defaultValue: 'Has LinkedIn / GitHub / Portfolio' })}</span>
          </label>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <input
              type="checkbox"
              checked={onlyWithCoverLetter}
              onChange={(e) => setOnlyWithCoverLetter(e.target.checked)}
            />
            <span>{t('ats.filter_has_cover_letter', { defaultValue: 'Includes cover letter' })}</span>
          </label>
            </div>
          </div>
        )}
      </section>

      {/* Lista compactă de aplicanți */}
      {filteredApplications.length === 0 ? (
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e5e7eb',
            borderRadius: '10px',
            padding: '44px 24px',
            textAlign: 'center',
          }}
        >
          <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#111827', margin: '0 0 6px' }}>
            {t('triage.empty_title', { defaultValue: 'No applications match your filters' })}
          </h3>
          <p style={{ fontSize: '0.85rem', color: '#6b7280', margin: 0 }}>
            {t('triage.empty_desc', { defaultValue: 'Try adjusting the filters above or check another pipeline stage.' })}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {filteredApplications.map((app) => {
            const cand = app.profiles || {}
            const isPublicProfile = Boolean(cand.is_public)
            const fullName =
              [cand.first_name, cand.last_name].filter(Boolean).join(' ') ||
              cand.username ||
              t('employerApplications.unnamed_candidate', { defaultValue: 'Candidate' })
            const initials = fullName
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()

            const skills = Array.isArray(cand.skills) ? cand.skills : []
            const matchedSet = new Set(app._match.matched.map((s) => s.toLowerCase()))
            const education = Array.isArray(cand.education) ? cand.education : []
            const languages = Array.isArray(cand.languages) ? cand.languages : []
            const experience = Array.isArray(cand.work_experience) ? cand.work_experience : []
            const topEdu = education[0]
            const topEduBadge = topEdu ? getEducationLevelLabel(topEdu.level, t) || topEdu.degree : null
            const isExpanded = expandedIds.has(app.id)

            // Butonul X este activ doar dacă statusul este 'acceptata' sau 'respinsa'
            const canDismiss = app.status === 'acceptata' || app.status === 'respinsa'
            const showStatusBadge = app.status !== 'noua'
            const badgeStyle = STATUS_BADGE_STYLES[app.status] || STATUS_BADGE_STYLES.vizualizata

            return (
              <article
                key={app.id}
                style={{
                  position: 'relative',
                  backgroundColor: '#ffffff',
                  border: '1px solid #e5e7eb',
                  borderRadius: '10px',
                  padding: '14px 40px 14px 18px',
                }}
              >
                {/* Buton X în dreapta-sus (blocat până la Accepted / Rejected) */}
                <button
                  type="button"
                  disabled={!canDismiss}
                  onClick={() => handleDismissCard(app)}
                  title={
                    canDismiss
                      ? t('ats.dismiss_enabled_tip', { defaultValue: 'Remove resolved candidate from list' })
                      : t('ats.dismiss_disabled_tip', { defaultValue: 'Available only after setting status to Accepted or Rejected' })
                  }
                  aria-label={t('ats.dismiss_label', { defaultValue: 'Dismiss candidate' })}
                  style={{
                    position: 'absolute',
                    top: '10px',
                    right: '10px',
                    width: '24px',
                    height: '24px',
                    borderRadius: '6px',
                    border: '1px solid transparent',
                    backgroundColor: 'transparent',
                    color: canDismiss ? '#6b7280' : '#d1d5db',
                    fontSize: '15px',
                    fontWeight: 700,
                    lineHeight: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 0,
                  }}
                >
                  ×
                </button>

                {/* Rândul compact principal (fără checkbox, fără butoane New / Viewed) */}
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '11px', minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '8px',
                        backgroundColor: '#ecfdf5',
                        color: '#047857',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {initials}
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
                        {isPublicProfile ? (
                          <Link
                            to={`/candidates/${cand.id}`}
                            style={{
                              fontWeight: 700,
                              fontSize: '0.95rem',
                              color: '#111827',
                              textDecoration: 'none',
                              borderBottom: '1px dashed #059669',
                            }}
                            title="View full public profile"
                          >
                            {fullName} ↗
                          </Link>
                        ) : (
                          <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#111827' }}>
                            {fullName}
                          </span>
                        )}

                        <span
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            padding: '2px 7px',
                            borderRadius: '999px',
                            backgroundColor: isPublicProfile ? '#ecfdf5' : '#f3f4f6',
                            color: isPublicProfile ? '#047857' : '#6b7280',
                          }}
                        >
                          {isPublicProfile ? 'Public profile' : 'Private profile'}
                        </span>

                        <span
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            padding: '1px 7px',
                            borderRadius: '999px',
                            backgroundColor: '#f3f4f6',
                            color: '#374151',
                          }}
                        >
                          {experienceLabel(app._expKey)}
                        </span>

                        {topEduBadge && (
                          <span
                            style={{
                              fontSize: '0.7rem',
                              fontWeight: 600,
                              padding: '1px 7px',
                              borderRadius: '999px',
                              backgroundColor: '#eff6ff',
                              color: '#1d4ed8',
                            }}
                          >
                            {topEduBadge}
                          </span>
                        )}

                        {app._match.percent > 0 && (
                          <span
                            title={app._match.matched.join(', ')}
                            style={{
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              padding: '1px 7px',
                              borderRadius: '999px',
                              backgroundColor: app._match.percent >= 70 ? '#ecfdf5' : '#fefce8',
                              color: app._match.percent >= 70 ? '#047857' : '#a16207',
                              border: app._match.percent >= 70 ? '1px solid #a7f3d0' : '1px solid #fef08a',
                            }}
                          >
                            {t('jobBoardExtras.skill_match', { percent: app._match.percent })}
                          </span>
                        )}

                        {/* Metadata status: apare doar după ce a fost vizualizată (Viewed) sau mutată în Interview/Accepted/Rejected */}
                        {showStatusBadge && (
                          <span
                            style={{
                              fontSize: '0.7rem',
                              fontWeight: 600,
                              padding: '1px 7px',
                              borderRadius: '999px',
                              backgroundColor: badgeStyle.bg,
                              color: badgeStyle.color,
                              border: `1px solid ${badgeStyle.border}`,
                            }}
                          >
                            {t(`triage.status_${app.status}`, { defaultValue: app.status })}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 12px', fontSize: '0.78rem', color: '#6b7280', marginTop: '3px' }}>
                        <span>{formatAppliedDate(app.created_at)}</span>
                        {(cand.city || cand.country) && (
                          <span>• {[cand.city, cand.country].filter(Boolean).join(', ')}</span>
                        )}
                        {cand.availability && (
                          <span>• {availabilityLabel(cand.availability)}</span>
                        )}
                        {skills.length > 0 && (
                          <span style={{ color: '#374151', fontWeight: 500 }}>
                            • {skills.slice(0, 3).join(', ')}{skills.length > 3 ? ` +${skills.length - 3}` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Acțiuni decizie: Segmented control (Interview / Accepted / Rejected) + See more */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
                    <div className="emp-seg-group" role="group" aria-label={t('ats.decision_stages', { defaultValue: 'Pipeline stage' })}>
                      {DECISION_STAGES.map((st) => {
                        const isCurrent = app.status === st
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => {
                              if (st === 'respinsa') {
                                setRejectionDraftFor(app.id)
                                setRejectionReason('')
                              } else {
                                handleUpdateStatus(app.id, st)
                              }
                            }}
                            className={`emp-seg-btn${isCurrent ? ' emp-seg-btn--active' : ''}`}
                          >
                            {t(`triage.status_${st}`, { defaultValue: st })}
                          </button>
                        )
                      })}
                    </div>

                    {rejectionDraftFor === app.id && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', width: '100%' }}>
                        <select
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          style={{ ...compactSelectStyle, fontSize: '0.75rem', padding: '4px 8px' }}
                        >
                          <option value="">{t('ats.rejection_reason_placeholder', { defaultValue: 'Select reason (optional)...' })}</option>
                          <option value="position_filled">{t('ats.rejection_position_filled', { defaultValue: 'Position filled' })}</option>
                          <option value="experience_mismatch">{t('ats.rejection_experience_mismatch', { defaultValue: 'Experience mismatch' })}</option>
                          <option value="tech_stack_mismatch">{t('ats.rejection_tech_stack_mismatch', { defaultValue: 'Tech stack mismatch' })}</option>
                          <option value="other">{t('ats.rejection_other', { defaultValue: 'Other' })}</option>
                        </select>
                        <button type="button" onClick={() => handleRejectionConfirm(app.id)} style={{ padding: '4px 10px', borderRadius: '6px', border: 'none', backgroundColor: '#dc2626', color: '#fff', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}>
                          {t('ats.confirm_reject', { defaultValue: 'Confirm' })}
                        </button>
                        <button type="button" onClick={() => { setRejectionDraftFor(null); setRejectionReason('') }} style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #d1d5db', backgroundColor: '#fff', fontSize: '0.75rem', cursor: 'pointer' }}>
                          {t('common.cancel', { defaultValue: 'Cancel' })}
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => handleToggleExpand(app)}
                      aria-expanded={isExpanded}
                      style={{
                        padding: '5px 11px',
                        borderRadius: '6px',
                        border: '1px solid #d1d5db',
                        backgroundColor: isExpanded ? '#f3f4f6' : '#ffffff',
                        color: '#111827',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {isExpanded
                        ? `${t('jobBoard.see_less', { defaultValue: 'See less' })} ▴`
                        : `${t('jobBoard.see_more', { defaultValue: 'See more' })} ▾`}
                    </button>
                  </div>
                </div>

                {/* Detalii extinse ATS (la click pe See more -> marchează automat Viewed) */}
                {isExpanded && (
                  <div
                    style={{
                      marginTop: '14px',
                      paddingTop: '14px',
                      borderTop: '1px solid #f3f4f6',
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                      gap: '18px',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.83rem' }}>
                      {isPublicProfile ? (
                        <>
                          {cand.about_me && (
                            <p style={{ margin: 0, color: '#374151', lineHeight: 1.55 }}>{cand.about_me}</p>
                          )}
                        </>
                      ) : (
                        <div
                          style={{
                            padding: '10px 12px',
                            borderRadius: '8px',
                            backgroundColor: '#f9fafb',
                            border: '1px solid #e5e7eb',
                            fontSize: '0.8rem',
                            color: '#6b7280',
                          }}
                        >
                          This candidate has a private profile. Only details submitted with this application are visible.
                        </div>
                      )}

                      {app.cover_letter && (
                        <div>
                          <div style={microLabelStyle}>{t('employerApplications.cover_letter', { defaultValue: 'Cover letter' })}</div>
                          <p style={{ margin: '3px 0 0', color: '#374151', whiteSpace: 'pre-line', lineHeight: 1.5 }}>{app.cover_letter}</p>
                        </div>
                      )}

                      {isPublicProfile && (
                        <>
                          {skills.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                              {skills.map((skill, idx) => {
                                const isMatched = matchedSet.has(skill.toLowerCase())
                                return (
                                  <span
                                    key={idx}
                                    style={{
                                      fontSize: '0.73rem',
                                      fontWeight: isMatched ? 600 : 500,
                                      padding: '2px 8px',
                                      borderRadius: '5px',
                                      backgroundColor: isMatched ? '#ecfdf5' : '#f3f4f6',
                                      color: isMatched ? '#047857' : '#1f2937',
                                      border: isMatched ? '1px solid #a7f3d0' : '1px solid transparent',
                                    }}
                                  >
                                    {isMatched ? `✓ ${skill}` : skill}
                                  </span>
                                )
                              })}
                            </div>
                          )}

                          {experience.length > 0 && (
                            <div>
                              <div style={{ ...microLabelStyle, marginBottom: '4px' }}>
                                {t('profile.nav.experience', { defaultValue: 'Work experience' })}
                              </div>
                              {experience.map((exp, idx) => (
                                <div key={idx} style={{ marginBottom: '6px' }}>
                                  <div style={{ fontWeight: 600, color: '#111827' }}>
                                    {exp.role} · <span style={{ color: '#4b5563', fontWeight: 500 }}>{exp.company}</span>
                                  </div>
                                  {exp.description && (
                                    <p style={{ margin: '2px 0 0', color: '#6b7280', fontSize: '0.8rem' }}>{exp.description}</p>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          {education.length > 0 && (
                            <div>
                              <div style={{ ...microLabelStyle, marginBottom: '3px' }}>
                                {t('profile.nav.education', { defaultValue: 'Education' })}
                              </div>
                              {education.map((edu, idx) => (
                                <div key={idx} style={{ color: '#374151' }}>
                                  <strong>{edu.degree || edu.school}</strong>
                                  {edu.degree && edu.school ? ` · ${edu.school}` : ''}
                                  {(edu.start_year || edu.end_year) ? ` (${edu.start_year || '?'} – ${edu.end_year || '?'})` : ''}
                                </div>
                              ))}
                            </div>
                          )}

                          {languages.length > 0 && (
                            <div style={{ color: '#374151' }}>
                              <span style={microLabelStyle}>{t('profile.languages', { defaultValue: 'Languages' })}: </span>
                              {languages.map((l) => `${l.language} (${l.level})`).join(', ')}
                            </div>
                          )}

                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', paddingTop: '4px' }}>
                            {cand.phone && <span style={{ color: '#374151' }}>{cand.phone}</span>}
                            {cand.username && (
                              <Link to={`/candidates/${cand.id}`} target="_blank" rel="noopener noreferrer" style={{ color: '#059669', fontWeight: 600, textDecoration: 'none' }}>
                                {t('triage.view_profile', { defaultValue: 'View full profile' })} ↗
                              </Link>
                            )}
                            {toSafeHttpUrl(cand.linkedin_url) && (
                              <a href={toSafeHttpUrl(cand.linkedin_url)} target="_blank" rel="noopener noreferrer" style={{ color: '#059669', fontWeight: 600 }}>
                                LinkedIn ↗
                              </a>
                            )}
                            {toSafeHttpUrl(cand.github_url) && (
                              <a href={toSafeHttpUrl(cand.github_url)} target="_blank" rel="noopener noreferrer" style={{ color: '#059669', fontWeight: 600 }}>
                                GitHub ↗
                              </a>
                            )}
                            {toSafeHttpUrl(cand.portfolio_url) && (
                              <a href={toSafeHttpUrl(cand.portfolio_url)} target="_blank" rel="noopener noreferrer" style={{ color: '#059669', fontWeight: 600 }}>
                                {t('profile.portfolio', { defaultValue: 'Portfolio' })} ↗
                              </a>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    {/* Note interne echipă */}
                    <div
                      style={{
                        backgroundColor: '#f9fafb',
                        border: '1px solid #f3f4f6',
                        borderRadius: '8px',
                        padding: '12px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '8px',
                      }}
                    >
                      <div>
                        <label
                          htmlFor={`notes-${app.id}`}
                          style={{ display: 'block', ...microLabelStyle, marginBottom: '6px' }}
                        >
                          {t('triage.notes_label', { defaultValue: 'Internal team notes' })}
                        </label>
                        <textarea
                          id={`notes-${app.id}`}
                          rows={3}
                          value={notesDrafts[app.id] ?? ''}
                          onChange={(e) => setNotesDrafts((prev) => ({ ...prev, [app.id]: e.target.value }))}
                          placeholder={t('triage.notes_placeholder', { defaultValue: 'Interview notes, availability, salary...' })}
                          style={{
                            width: '100%',
                            padding: '8px 10px',
                            fontSize: '0.8rem',
                            border: '1px solid #d1d5db',
                            borderRadius: '6px',
                            backgroundColor: '#ffffff',
                            fontFamily: 'inherit',
                            resize: 'vertical',
                            boxSizing: 'border-box',
                          }}
                        />
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                        {savedNotesId === app.id && (
                          <span style={{ fontSize: '0.75rem', color: '#047857', fontWeight: 600 }}>
                            ✓ {t('triage.notes_saved', { defaultValue: 'Saved' })}
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={savingNotesId === app.id}
                          onClick={() => handleSaveNotes(app.id)}
                          style={{
                            padding: '5px 11px',
                            borderRadius: '6px',
                            border: '1px solid #d1d5db',
                            backgroundColor: '#ffffff',
                            color: '#111827',
                            fontSize: '0.76rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          {t('triage.save_notes', { defaultValue: 'Save notes' })}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

const statCardStyle = {
  backgroundColor: '#ffffff',
  border: '1px solid #e5e7eb',
  borderRadius: '10px',
  padding: '14px 16px',
}

const statLabelStyle = {
  fontSize: '0.74rem',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: '#6b7280',
  marginBottom: '4px',
}

const statValueStyle = {
  fontSize: '1.35rem',
  fontWeight: 700,
  color: '#111827',
  lineHeight: 1.2,
}

const statSubStyle = {
  fontSize: '0.78rem',
  color: '#6b7280',
  marginTop: '4px',
}

const compactSelectStyle = {
  padding: '6px 9px',
  borderRadius: '7px',
  border: '1px solid #d1d5db',
  backgroundColor: '#ffffff',
  fontSize: '0.8rem',
  color: '#111827',
}

const microLabelStyle = {
  fontSize: '0.72rem',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: '#6b7280',
}