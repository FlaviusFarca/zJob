import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useTranslation } from 'react-i18next'
import JobForm, { validateJobForm } from '../components/employer/JobForm'
import './employer.css'

const DRAFT_KEY = 'zjob_draft_job'

const INITIAL_FORM = {
  company_id: '',
  title: '',
  description: '',
  responsibilities: '',
  requirements: '',
  benefits: '',
  country: 'România',
  city: '',
  work_mode: 'on-site',
  experience_level: 'entry',
  job_type: 'full-time',
  salary_min: '',
  salary_max: '',
}

function hasDraftContent(f) {
  return Boolean(
    f.title.trim() ||
    f.description.trim() ||
    f.responsibilities.trim() ||
    f.requirements.trim() ||
    f.benefits.trim() ||
    f.city.trim() ||
    f.salary_min !== '' ||
    f.salary_max !== ''
  )
}

export default function CreateJobPage() {
  const { profile } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const requestedCompanyId = searchParams.get('company_id')

  const [myCompanies, setMyCompanies] = useState([])
  const [suggestedCompany, setSuggestedCompany] = useState(null)
  const [joiningSuggested, setJoiningSuggested] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [draftNotice, setDraftNotice] = useState('')
  const [form, setForm] = useState(INITIAL_FORM)
  const draftLoadedRef = useRef(false)
  const noticeTimerRef = useRef(null)

  const draftKey = profile?.id ? `${DRAFT_KEY}:${profile.id}` : null

  useEffect(() => {
    if (!draftKey) return
    try {
      const raw = localStorage.getItem(draftKey)
      if (raw) {
        const draft = JSON.parse(raw)
        setForm((prev) => ({
          ...prev,
          ...draft,
          company_id: prev.company_id || draft.company_id || '',
        }))
        setDraftNotice(t('createJob.draft_restored', { defaultValue: 'Draft restored.' }))
        noticeTimerRef.current = setTimeout(() => setDraftNotice(''), 3500)
      }
    } catch {
      // ignore invalid draft
    } finally {
      draftLoadedRef.current = true
    }

    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current)
    }
  }, [t, draftKey])

  useEffect(() => {
    if (!draftLoadedRef.current || !draftKey) return
    const timer = setTimeout(() => {
      try {
        if (hasDraftContent(form)) {
          localStorage.setItem(draftKey, JSON.stringify(form))
        } else {
          localStorage.removeItem(draftKey)
        }
      } catch {
        // ignore storage errors
      }
    }, 400)

    return () => clearTimeout(timer)
  }, [form, draftKey])

  useEffect(() => {
    if (!profile?.id) return
    let isMounted = true

    async function loadCompanies() {
      const [membersRes, domainMatchRes] = await Promise.all([
        supabase
          .from('company_members')
          .select('role, companies ( id, name, status )')
          .eq('user_id', profile.id),
        supabase.rpc('find_company_by_email_domain'),
      ])

      if (!isMounted) return

      const list = (membersRes.data || [])
        .map((m) => m.companies)
        .filter(Boolean)

      setMyCompanies(list)

      if (list.length > 0) {
        setForm((f) => {
          const preferredId =
            requestedCompanyId && list.some((c) => c.id === requestedCompanyId)
              ? requestedCompanyId
              : list.some((c) => c.id === f.company_id)
                ? f.company_id
                : list[0].id
          return { ...f, company_id: preferredId }
        })
      }

      if (domainMatchRes.data && !list.some((c) => c.id === domainMatchRes.data.id)) {
        setSuggestedCompany(domainMatchRes.data)
      }

      setLoading(false)
    }

    loadCompanies()
    return () => { isMounted = false }
  }, [profile?.id])

  const handleJoinSuggested = async () => {
    if (!suggestedCompany || joiningSuggested) return
    setJoiningSuggested(true)
    setError('')
    try {
      const { error: joinErr } = await supabase.rpc('join_company_by_email_domain', {
        target_company_id: suggestedCompany.id,
      })
      if (joinErr) throw joinErr
      setMyCompanies((prev) => [...prev, suggestedCompany])
      setForm((f) => ({ ...f, company_id: suggestedCompany.id }))
      setSuggestedCompany(null)
    } catch (err) {
      setError(err.message || t('createJob.err_join_company', { defaultValue: 'Could not join company.' }))
    } finally {
      setJoiningSuggested(false)
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!form.company_id) {
      setError(t('createJob.err_company_required', { defaultValue: 'Please select a company.' }))
      return
    }

    const validationErr = validateJobForm(form, t)
    if (validationErr) {
      setError(validationErr)
      return
    }

    setSubmitting(true)
    try {
      const { error: insertErr } = await supabase.from('jobs').insert({
        company_id: form.company_id,
        title: form.title.trim(),
        description: form.description.trim() || null,
        responsibilities: form.responsibilities.trim(),
        requirements: form.requirements.trim(),
        benefits: form.benefits.trim() || null,
        country: form.country.trim() || null,
        city: form.city.trim() || null,
        work_mode: form.work_mode,
        is_remote: form.work_mode === 'remote',
        experience_level: form.experience_level,
        job_type: form.job_type,
        salary_min: form.salary_min !== '' ? Number(form.salary_min) : null,
        salary_max: form.salary_max !== '' ? Number(form.salary_max) : null,
        status: 'activ',
      })

      if (insertErr) throw insertErr
      try {
        localStorage.removeItem(DRAFT_KEY)
      } catch {
        // ignore
      }
      navigate('/jobs')
    } catch (err) {
      setError(err.message || t('createJob.err_publish', { defaultValue: 'Failed to publish job.' }))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="emp-page emp-page--jobs">
        <div className="emp-card">
          <div className="emp-skeleton-list" aria-busy="true" aria-label={t('common.loading', { defaultValue: 'Loading...' })}>
            {[0, 1, 2].map((i) => (
              <div key={i} className="emp-skeleton-row">
                <span className="emp-skeleton-line emp-skeleton-line--lg" />
                <span className="emp-skeleton-line emp-skeleton-line--xs" />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (myCompanies.length === 0) {
    return (
      <div className="emp-page emp-page--narrow">
        <div className="emp-card emp-empty">
          <h1 className="emp-empty__title">{t('createJob.no_company_title', { defaultValue: 'Add a company first' })}</h1>
          <p className="emp-empty__desc">
            {t('createJob.no_company_desc', { defaultValue: 'You need at least one company to post a job listing.' })}
          </p>
          {suggestedCompany ? (
            <button
              type="button"
              disabled={joiningSuggested}
              onClick={handleJoinSuggested}
              className="emp-btn emp-btn--primary"
            >
              {joiningSuggested
                ? t('common.loading', { defaultValue: 'Loading...' })
                : t('createJob.join_company_btn', { name: suggestedCompany.name, defaultValue: `Join ${suggestedCompany.name}` })}
            </button>
          ) : (
            <Link to="/dashboard/company/new" className="emp-btn emp-btn--primary">
              + {t('companies.add_company', { defaultValue: 'Add company' })}
            </Link>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="emp-page emp-page--jobs">
      <header className="emp-header">
        <div>
          <h1 className="emp-title">{t('createJob.title', { defaultValue: 'Post a new job' })}</h1>
          <p className="emp-subtitle">{t('createJob.subtitle', { defaultValue: 'Fill in the role details and preview how it appears to candidates.' })}</p>
        </div>
        {draftNotice && <span className="emp-row__meta">{draftNotice}</span>}
      </header>

      <JobForm
        mode="create"
        form={form}
        onChange={handleChange}
        onWorkModeChange={(work_mode) => setForm((prev) => ({ ...prev, work_mode }))}
        onSubmit={handleSubmit}
        submitting={submitting}
        error={error}
        companies={myCompanies}
        cancelTo="/jobs"
        submitLabel={t('createJob.publish_btn', { defaultValue: 'Publish job' })}
        cancelLabel={t('common.cancel', { defaultValue: 'Cancel' })}
      />
    </div>
  )
}
