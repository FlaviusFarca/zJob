export function isDigitalProfileComplete(profile) {
  if (!profile) return false

  return Boolean(
    (profile.about_me?.trim().length >= 20) ||
    (Array.isArray(profile.skills) && profile.skills.length > 0) ||
    (Array.isArray(profile.work_experience) && profile.work_experience.length > 0)
  )
}

// Backward-compatible alias
export const isCandidateProfileComplete = isDigitalProfileComplete
