export const ROLES = {
  candidate: 'candidat',
  employer: 'angajator',
  admin: 'admin',
}

export const JOB_STATUS = {
  active: 'activ',
}

export const APPLICATION_STATUS = {
  viewed: 'vizualizata',
  accepted: 'acceptata',
}

export const DASHBOARD_LIMITS = {
  applications: 5,
  jobs: 6,
}

export const viewedJobsKey = (profileId) => `jobusor:viewed-jobs:${profileId}`
