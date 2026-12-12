import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { business } from '../../config'
import { IconClose, IconMenu, IconPhone } from '../Icons'
import ThemeButton from '../ThemeButton'
import { SECTION_LINKS } from './sectionLinks'

export default function LandingNav({ t, locale, onLocale, theme, resolved, onTheme }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()
  const menuButtonRef = useRef(null)
  const firstLinkRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      window.requestAnimationFrame(() => {
        menuButtonRef.current?.focus()
      })
    }
    window.addEventListener('keydown', onKey)
    const frame = window.requestAnimationFrame(() => {
      firstLinkRef.current?.focus()
    })
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const closeMenu = () => {
    setMenuOpen(false)
    window.requestAnimationFrame(() => {
      menuButtonRef.current?.focus()
    })
  }

  return (
    <header className={`nav-pill land-nav relative w-full${menuOpen ? ' is-open' : ''}`}>
      <div className="page-frame land-nav-bar flex items-center gap-3">
        <a href="#top" className="group flex min-w-0 items-center" onClick={() => setMenuOpen(false)}>
          <span className="nav-brand-plate">
            <img src="/logo.webp" alt={business.name} className="brand-logo" />
          </span>
        </a>

        <nav className="land-nav-desktop hidden items-center gap-0.5 lg:flex" aria-label={t.navLabel}>
          {SECTION_LINKS.map((link) => {
            const Icon = link.icon
            return (
              <a key={link.href} href={link.href} className="nav-link">
                <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                {t[link.key]}
              </a>
            )
          })}
        </nav>

        <div className="land-nav-tools ms-auto flex shrink-0 items-center gap-2">
          <LangSwitch locale={locale} onLocale={onLocale} t={t} />
          <ThemeButton mode={theme} resolved={resolved} onTheme={onTheme} t={t} />
          <a href={`tel:${business.phoneTel}`} className="icon-btn" aria-label={t.call}>
            <IconPhone />
          </a>
          <Link to="/login" className="nav-admin max-sm:!hidden">
            {t.navAdmin}
          </Link>
          <button
            ref={menuButtonRef}
            type="button"
            className="icon-btn lg:hidden"
            data-testid="mobile-menu"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-label={menuOpen ? t.closeMenu : t.menu}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <IconClose /> : <IconMenu />}
          </button>
        </div>
      </div>

      <div id={menuId} hidden={!menuOpen} className="land-nav-menu absolute inset-x-0 top-full z-20 lg:hidden">
        <div className="page-frame pb-3 pt-2">
          <nav className="land-nav-drawer glass-card rounded-xl p-2" aria-label={t.navLabel}>
            {SECTION_LINKS.map((link, index) => {
              const Icon = link.icon
              return (
                <a
                  key={link.href}
                  ref={index === 0 ? firstLinkRef : undefined}
                  href={link.href}
                  className="nav-link"
                  onClick={closeMenu}
                >
                  <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                  {t[link.key]}
                </a>
              )
            })}
            <Link to="/login" className="nav-admin mt-1 w-full" onClick={closeMenu}>
              {t.navAdmin}
            </Link>
          </nav>
        </div>
      </div>
    </header>
  )
}

function LangSwitch({ locale, onLocale, t }) {
  return (
    <div className="land-lang flex rounded-full p-0.5 text-xs font-semibold" role="group" aria-label={t.language}>
      {['en', 'ur'].map((code) => (
        <button
          key={code}
          type="button"
          className={`land-lang-btn rounded-full px-2.5 py-1.5 uppercase transition ${locale === code ? 'is-on' : ''}`}
          onClick={() => onLocale(code)}
          aria-pressed={locale === code}
        >
          {code}
        </button>
      ))}
    </div>
  )
}
