// src/lib/jobConstants.js
export const LOCATION_DATA = {
  România: ['București', 'Cluj-Napoca', 'Timișoara', 'Iași', 'Brașov', 'Constanța', 'Craiova', 'Galați', 'Oradea', 'Ploiești', 'Sibiu', 'Arad', 'Pitești'],
  'Statele Unite': ['New York', 'San Francisco', 'Los Angeles', 'Chicago', 'Austin', 'Seattle', 'Miami'],
  'Marea Britanie': ['Londra', 'Manchester', 'Birmingham', 'Edinburgh', 'Glasgow'],
  Germania: ['Berlin', 'München', 'Hamburg', 'Frankfurt', 'Köln'],
  Franța: ['Paris', 'Lyon', 'Marseille', 'Toulouse', 'Nice'],
  Italia: ['Roma', 'Milano', 'Napoli', 'Torino', 'Palermo'],
  Spania: ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Zaragoza'],
}

export const EXPERIENCE_LEVEL_OPTIONS = [
  { value: 'fara experienta', i18nKey: 'jobs.exp_none', fallback: 'Fără experiență' },
  { value: 'entry', i18nKey: 'jobs.exp_entry', fallback: 'Entry-level (0–2 ani)' },
  { value: 'mid', i18nKey: 'jobs.exp_mid', fallback: 'Mid-level (2–5 ani)' },
  { value: 'senior', i18nKey: 'jobs.exp_senior', fallback: 'Senior (5+ ani)' },
  { value: 'executiv', i18nKey: 'jobs.exp_exec', fallback: 'Executiv / Director' },
]

export const JOB_TYPE_OPTIONS = [
  { value: 'full-time', i18nKey: 'jobs.type_full_time', fallback: 'Full-time' },
  { value: 'part-time', i18nKey: 'jobs.type_part_time', fallback: 'Part-time' },
  { value: 'contract', i18nKey: 'jobs.type_contract', fallback: 'Contract (PFA / SRL)' },
  { value: 'internship', i18nKey: 'jobs.type_internship', fallback: 'Internship' },
]

export const WORK_MODE_OPTIONS = [
  { value: 'on-site', i18nKey: 'jobs.mode_onsite', fallback: 'On-site' },
  { value: 'hybrid', i18nKey: 'jobs.mode_hybrid', fallback: 'Hybrid' },
  { value: 'remote', i18nKey: 'jobs.mode_remote', fallback: 'Remote' },
]