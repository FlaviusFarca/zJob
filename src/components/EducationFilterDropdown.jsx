import { useState, useRef, useEffect } from 'react'

export const EDUCATION_OPTIONS = [
  { key: 'high_school', label: 'High School', rank: 1 },
  { key: 'bachelor', label: "Bachelor's degree", rank: 2 },
  { key: 'master', label: "Master's degree", rank: 3 },
  { key: 'phd', label: 'PhD / Doctorate', rank: 4 },
]

export function normalizeEducationKey(rawDegree = '') {
  const d = String(rawDegree).toLowerCase()
  if (d.includes('phd') || d.includes('doctor')) return 'phd'
  if (d.includes('master')) return 'master'
  if (d.includes('bachelor') || d.includes('licent') || d.includes('licenț')) return 'bachelor'
  if (d.includes('high school') || d.includes('liceu') || d.includes('bacalaureat')) return 'high_school'
  return null
}

export function matchesSelectedEducation(candidateEducationArray, selectedKeys) {
  if (!selectedKeys || selectedKeys.length === 0) return true
  if (!Array.isArray(candidateEducationArray) || candidateEducationArray.length === 0) return false

  return candidateEducationArray.some((edu) => {
    const key = normalizeEducationKey(edu?.degree || edu?.level || '')
    return key && selectedKeys.includes(key)
  })
}

export default function EducationFilterDropdown({ selected, onChange }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const toggleKey = (key) => {
    if (selected.includes(key)) {
      onChange(selected.filter((k) => k !== key))
    } else {
      onChange([...selected, key])
    }
  }

  const label =
    selected.length === 0
      ? 'Education: Any'
      : selected.length === 1
        ? `Education: ${EDUCATION_OPTIONS.find((o) => o.key === selected[0])?.label}`
        : `Education: ${selected.length} selected`

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          height: '36px',
          padding: '0 12px',
          borderRadius: '8px',
          border: '1px solid #d1d5db',
          backgroundColor: selected.length > 0 ? '#ecfdf5' : '#ffffff',
          color: selected.length > 0 ? '#047857' : '#374151',
          fontSize: '0.82rem',
          fontWeight: selected.length > 0 ? 600 : 500,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <span>{label}</span>
        <span style={{ fontSize: '0.7rem' }}>▾</span>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: '42px',
            left: 0,
            zIndex: 30,
            width: '230px',
            backgroundColor: '#ffffff',
            border: '1px solid #e5e7eb',
            borderRadius: '10px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.08)',
            padding: '8px',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          <button
            type="button"
            onClick={() => onChange(['bachelor', 'master', 'phd'])}
            style={{
              textAlign: 'left',
              padding: '6px 8px',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: '#f0fdf4',
              color: '#047857',
              fontSize: '0.76rem',
              fontWeight: 600,
              cursor: 'pointer',
              marginBottom: '4px',
            }}
          >
            ✓ Bachelor&apos;s &amp; above (incl. Master/PhD)
          </button>

          {EDUCATION_OPTIONS.map((opt) => (
            <label
              key={opt.key}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 8px',
                borderRadius: '6px',
                fontSize: '0.82rem',
                color: '#111827',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={selected.includes(opt.key)}
                onChange={() => toggleKey(opt.key)}
                style={{ accentColor: '#059669' }}
              />
              <span>{opt.label}</span>
            </label>
          ))}

          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              style={{
                marginTop: '4px',
                padding: '5px',
                border: 'none',
                background: 'transparent',
                color: '#6b7280',
                fontSize: '0.75rem',
                cursor: 'pointer',
              }}
            >
              Clear selection
            </button>
          )}
        </div>
      )}
    </div>
  )
}
