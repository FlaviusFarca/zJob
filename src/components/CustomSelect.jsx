import { useEffect, useId, useRef, useState } from 'react'

export default function CustomSelect({
  id,
  name,
  value,
  onChange,
  options = [],
  disabled = false,
  className = '',
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-required': ariaRequired,
  'aria-describedby': ariaDescribedBy,
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const listboxId = useId()

  const selectedOption = options.find((opt) => opt.value === value) || options[0]

  useEffect(() => {
    if (!open) return undefined
    const handleOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }
    const handleEscape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open])

  const emitChange = (nextValue) => {
    setOpen(false)
    if (nextValue === value) return
    onChange?.({ target: { name, value: nextValue } })
  }

  const handleKeyDown = (event) => {
    if (disabled) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        setOpen(true)
        return
      }
      const currentIdx = Math.max(0, options.findIndex((o) => o.value === value))
      const delta = event.key === 'ArrowDown' ? 1 : -1
      const nextIdx = (currentIdx + delta + options.length) % options.length
      if (options[nextIdx]) {
        onChange?.({ target: { name, value: options[nextIdx].value } })
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      setOpen((prev) => !prev)
    }
  }

  return (
    <div className={`custom-select ${disabled ? 'custom-select--disabled' : ''} ${className}`} ref={rootRef}>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-required={ariaRequired}
        aria-describedby={ariaDescribedBy}
        disabled={disabled}
        className={`custom-select__trigger ${open ? 'is-open' : ''}`}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
      >
        <span className="custom-select__value">{selectedOption?.label || ''}</span>
        <svg
          className={`custom-select__chevron ${open ? 'is-open' : ''}`}
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && !disabled && (
        <div id={listboxId} role="listbox" className="custom-select__menu">
          {options.map((opt) => {
            const isSelected = opt.value === value
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`custom-select__option ${isSelected ? 'is-selected' : ''}`}
                onClick={() => emitChange(opt.value)}
              >
                <span>{opt.label}</span>
                {isSelected && (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
