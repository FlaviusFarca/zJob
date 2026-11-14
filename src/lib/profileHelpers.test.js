import { describe, it, expect } from 'vitest'
import {
  calculateProfileCompleteness,
  normalizeUrl,
  getHighestEducation,
  getCandidateMaxEducationRank,
} from './profileHelpers'

const t = (key, opts = {}) => opts.defaultValue ?? key

describe('normalizeUrl', () => {
  it('adds https:// to bare domains', () => {
    expect(normalizeUrl('linkedin.com/in/test')).toBe('https://linkedin.com/in/test')
    expect(normalizeUrl('example.com')).toBe('https://example.com')
  })

  it('keeps existing http/https URLs', () => {
    expect(normalizeUrl('https://github.com/user')).toBe('https://github.com/user')
    expect(normalizeUrl('http://example.com')).toBe('http://example.com')
    expect(normalizeUrl('HTTPS://EXAMPLE.COM')).toBe('HTTPS://EXAMPLE.COM')
  })

  it('returns empty string for empty/whitespace input', () => {
    expect(normalizeUrl('')).toBe('')
    expect(normalizeUrl('   ')).toBe('')
    expect(normalizeUrl(null)).toBe('')
    expect(normalizeUrl(undefined)).toBe('')
  })

  it('trims and prefixes trimmed value', () => {
    expect(normalizeUrl('  github.com/u  ')).toBe('https://github.com/u')
  })
})

describe('calculateProfileCompleteness', () => {
  const completeData = {
    firstName: 'Ana',
    lastName: 'Pop',
    city: 'Cluj-Napoca',
    availability: 'imediat',
    aboutMe: 'Descriere suficient de lunga pentru a trece pragul de cincizeci de caractere.',
    workExperience: [{ role: 'Dev', company: 'Acme' }],
    noExperience: false,
    education: [{ school: 'UBB', degree: 'Info' }],
    skills: ['React', 'JS', 'CSS'],
    languages: [{ language: 'Engleză', level: 'B2' }],
    certifications: [],
    projects: [],
    linkedinUrl: 'https://linkedin.com/in/ana',
    githubUrl: '',
    portfolioUrl: '',
  }

  it('returns 100% score and no missing steps when profile is fully complete', () => {
    const { score, missingSteps } = calculateProfileCompleteness(completeData, t)
    expect(score).toBe(100)
    expect(missingSteps).toEqual([])
  })

  it('awards extras points for project/cert/link alternatives', () => {
    const withProject = { ...completeData, linkedinUrl: '', projects: [{ title: 'App' }] }
    expect(calculateProfileCompleteness(withProject, t).score).toBe(100)
    const withCert = { ...completeData, linkedinUrl: '', certifications: [{ name: 'AWS' }] }
    expect(calculateProfileCompleteness(withCert, t).score).toBe(100)
    const noExtras = { ...completeData, linkedinUrl: '', githubUrl: '', portfolioUrl: '' }
    const res = calculateProfileCompleteness(noExtras, t)
    expect(res.score).toBe(90)
    expect(res.missingSteps.some((s) => s.key === 'extras')).toBe(true)
  })

  it('returns partial score and missing steps for an empty/new profile', () => {
    const emptyData = {
      firstName: '',
      lastName: '',
      city: '',
      availability: '',
      aboutMe: '',
      workExperience: [],
      noExperience: false,
      education: [],
      skills: [],
      languages: [],
      certifications: [],
      projects: [],
      linkedinUrl: '',
      githubUrl: '',
      portfolioUrl: '',
    }
    const { score, missingSteps } = calculateProfileCompleteness(emptyData, t)
    expect(score).toBe(0)
    const keys = missingSteps.map((s) => s.key)
    expect(keys).toEqual(expect.arrayContaining(['name', 'location', 'about', 'experience', 'education', 'skills', 'languages', 'extras']))
  })

  it('counts noExperience as satisfying the experience step', () => {
    const data = { ...completeData, workExperience: [], noExperience: true }
    const { score, missingSteps } = calculateProfileCompleteness(data, t)
    expect(missingSteps.some((s) => s.key === 'experience')).toBe(false)
    expect(score).toBe(100)
  })

  it('requires at least 3 skills and about >= 50 chars', () => {
    const fewSkills = { ...completeData, skills: ['React', 'JS'] }
    const resSkills = calculateProfileCompleteness(fewSkills, t)
    expect(resSkills.missingSteps.some((s) => s.key === 'skills')).toBe(true)
    expect(resSkills.score).toBe(85)

    const shortBio = { ...completeData, aboutMe: 'Prea scurt' }
    const resBio = calculateProfileCompleteness(shortBio, t)
    expect(resBio.missingSteps.some((s) => s.key === 'about')).toBe(true)
    expect(resBio.score).toBe(80)
  })
})

describe('education level helpers', () => {
  it('returns highest education by rank', () => {
    const highest = getHighestEducation([
      { level: 'curs', degree: 'React' },
      { level: 'licenta', degree: 'Info' },
      { level: 'master', degree: 'AI' },
    ])
    expect(highest?.degree).toBe('AI')
  })

  it('treats legacy/missing levels as rank 0 without errors', () => {
    expect(getCandidateMaxEducationRank([{ school: 'Liceu' }, { level: 'necunoscut' }])).toBe(0)
    expect(getHighestEducation([{ school: 'X' }])).toEqual({ school: 'X' })
  })
})
