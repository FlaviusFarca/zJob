import { useTranslation } from 'react-i18next'
import { useState, useRef, useEffect } from 'react'

export default function LanguageSwitcher() {
  const { i18n } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef(null)

  const currentLanguage = i18n.resolvedLanguage || i18n.language

  const languages = [
    { code: 'ro', name: 'Romana', flag: '🇷🇴' },
    { code: 'en', name: 'English', flag: '🇬🇧' }
  ]

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng)
    setIsOpen(false)
  }

  // Inchide dropdown-ul la click in afara lui
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [dropdownRef])

  const activeLang = languages.find(l => l.code === currentLanguage) || languages[0]

  return (
    <div className="lang-switcher" ref={dropdownRef}>
      <button 
        className="lang-switcher__btn" 
        onClick={() => setIsOpen(!isOpen)}
        title="Schimba limba / Change language"
        aria-label={`Schimbă limba, limba curentă ${activeLang.name}`}
        aria-expanded={isOpen}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
        </svg>
        <span className="lang-switcher__code">{activeLang.code.toUpperCase()}</span>
      </button>

      {isOpen && (
        <div className="lang-switcher__menu">
          {languages.map(lang => (
            <button
              key={lang.code}
              className={`lang-switcher__option ${currentLanguage === lang.code ? 'lang-switcher__option--active' : ''}`}
              onClick={() => changeLanguage(lang.code)}
            >
              <span className="lang-switcher__flag">{lang.flag}</span>
              {lang.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
