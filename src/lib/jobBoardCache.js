export const FILTERS_STORAGE_KEY = 'jobusor:job-board-filters'
export const FILTER_COUNTS_STORAGE_KEY = 'jobusor:job-board-filter-counts'

const defaultFilters = {
  search: '', country: '', city: '', work_modes: [], experience_level: [], job_type: []
}

export function readSavedJobFilters() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(FILTERS_STORAGE_KEY) || 'null')
    if (!saved) return defaultFilters
    const { work_mode: legacyWorkMode, is_remote: legacyIsRemote, ...savedFilters } = saved
    return {
      ...defaultFilters,
      ...savedFilters,
      work_modes: saved.work_modes ?? (legacyWorkMode ? [legacyWorkMode] : legacyIsRemote ? ['remote'] : []),
    }
  } catch {
    return defaultFilters
  }
}

function getFilterCacheKey(filters) {
  return JSON.stringify({
    ...defaultFilters,
    ...filters,
    work_modes: [...(filters.work_modes || [])].sort(),
    experience_level: [...(filters.experience_level || [])].sort(),
    job_type: [...(filters.job_type || [])].sort(),
    search: (filters.search || '').trim(),
  })
}

export function readCachedJobCount(filters) {
  try {
    const cache = JSON.parse(sessionStorage.getItem(FILTER_COUNTS_STORAGE_KEY) || '{}')
    const count = cache[getFilterCacheKey(filters)]
    return Number.isInteger(count) && count >= 0 ? count : null
  } catch {
    return null
  }
}

export function saveCachedJobCount(filters, count) {
  try {
    const cache = JSON.parse(sessionStorage.getItem(FILTER_COUNTS_STORAGE_KEY) || '{}')
    cache[getFilterCacheKey(filters)] = count
    sessionStorage.setItem(FILTER_COUNTS_STORAGE_KEY, JSON.stringify(Object.fromEntries(Object.entries(cache).slice(-30))))
  } catch {
    // Ignore unavailable or full session storage; loading uses the default skeleton count.
  }
}
