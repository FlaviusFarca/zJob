import { useTranslation } from 'react-i18next'
import { useState, useRef, useEffect } from 'react'

export default function LanguageSwitcher() {
  const { i18n } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef(null)
  const currentLanguage = (i18n.resolvedLanguage || i18n.language).split('-')[0]
  const isEnglish = currentLanguage === 'en'

  const languages = [
    { code: 'ro', name: 'Română', nativeName: 'Limba română' },
    { code: 'en', name: 'English', nativeName: 'English language' },
  ]
  const activeLang = languages.find(language => language.code === currentLanguage) || languages[0]

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!dropdownRef.current?.contains(event.target)) setIsOpen(false)
    }
    const handleEscape = (event) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  const changeLanguage = (language) => {
    i18n.changeLanguage(language)
    setIsOpen(false)
  }

  return (
    <div className="lang-switcher" ref={dropdownRef}>
      <button
        type="button"
        className="lang-switcher__btn"
        onClick={() => setIsOpen(open => !open)}
        title="Schimbă limba / Change language"
        aria-label={`${isEnglish ? 'Change language' : 'Schimbă limba'}, ${activeLang.name}`}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-controls="language-switcher-menu"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
        </svg>
        <span className="lang-switcher__label">{isEnglish ? 'Language' : 'Limbă'}</span>
        <svg className={`lang-switcher__chevron ${isOpen ? 'lang-switcher__chevron--open' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {isOpen && (
        <div className="lang-switcher__menu" id="language-switcher-menu" role="group" aria-label={isEnglish ? 'Interface language' : 'Limba interfeței'}>
          <div className="lang-switcher__menu-heading">{isEnglish ? 'Interface language' : 'Limba interfeței'}</div>
          {languages.map(language => (
            <button
              key={language.code}
              type="button"
              className={`lang-switcher__option ${currentLanguage === language.code ? 'lang-switcher__option--active' : ''}`}
              onClick={() => changeLanguage(language.code)}
              aria-pressed={currentLanguage === language.code}
            >
              <span className="lang-switcher__option-copy">
                <span className="lang-switcher__option-name">{language.name}</span>
                <span className="lang-switcher__option-native">{language.nativeName}</span>
              </span>
              {currentLanguage === language.code && (
                <svg className="lang-switcher__check" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m5 12 4 4L19 6" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
