import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import ThemeButton from '../components/ThemeButton'
import { copy } from '../i18n'
import { NAV_ITEMS } from './nav'
import { useAdminCopy, usePortal } from './portal'
import { directory, readSession, signOut, staffName } from './session'

const ICONS = {
  dashboard: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  telephony: 'M8 4.5h2.2l1.2 3-1.6 1.1a12 12 0 0 0 5.6 5.6l1.1-1.6 3 1.2V16a2 2 0 0 1-2.2 2A14.5 14.5 0 0 1 6 6.7 2 2 0 0 1 8 4.5Z',
  logs: 'M6 5h12v14H6zM9 9h6M9 12h6M9 15h4',
  escalations: 'M12 4 3 19h18L12 4zM12 10v4M12 16.5h.01',
  live: 'M6 16.5 4 19V6.8A1.8 1.8 0 0 1 5.8 5h12.4A1.8 1.8 0 0 1 20 6.8v7.9a1.8 1.8 0 0 1-1.8 1.8H6Z',
  knowledge: 'M6 5.5h8.5A2.5 2.5 0 0 1 17 8v11H8.2A2.2 2.2 0 0 0 6 21.2V5.5zM6 18.2A2.2 2.2 0 0 1 8.2 16H17',
  analytics: 'M5 19V10M12 19V5M19 19v-7',
  settings: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM4.5 12h2M17.5 12h2M12 4.5v2M12 17.5v2',
  evaluation: 'M8 4h8v3H8zM7 7h10v13H7zM10 12h4M10 15h4',
  scorecards: 'M7 4h10v16H7zM10 8h4M10 12h4M10 16h2',
  confidence: 'M5 16c2-6 4-6 7-6s5 0 7 6M12 10V6',
}

function RailIcon({ id }) {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d={ICONS[id]} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

export default function AdminShell() {
  const portal = usePortal()
  const t = useAdminCopy()
  const publicCopy = copy[portal.locale]
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const session = readSession()
  const person = directory().find((staff) => staff.email === session?.email)
  const links = NAV_ITEMS.filter((item) => item.roles.includes(session?.role))

  function leave() {
    signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div className={`admin-root ${open ? 'nav-open' : ''}`}>
      <button type="button" className="admin-backdrop" aria-label={t.closeMenu} onClick={() => setOpen(false)} />
      <aside className="admin-rail" aria-label={publicCopy.navLabel}>
        <div className="admin-brand">
          <span className="logo-plate">
            <img className="logo-plate-mark" src="/logo.png" alt="ORION" />
          </span>
        </div>
        <nav className="admin-nav">
          {links.map((item) => (
            <NavLink
              key={item.id}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `admin-link ${isActive ? 'is-active' : ''}`}
              onClick={() => setOpen(false)}
            >
              <RailIcon id={item.id} />
              <span>{t[`nav${item.id[0].toUpperCase()}${item.id.slice(1)}`]}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="admin-main">
        <header className="admin-top">
          <button type="button" className="admin-menu" aria-label={t.menu} onClick={() => setOpen(true)}>
            <span />
            <span />
            <span />
          </button>
          <p className="admin-who">
            <span>{person ? staffName(person, portal.locale) : ''}</span>
            <span className="admin-muted-light">{t[`role${session?.role === 'administrator' ? 'Admin' : session?.role === 'evaluator' ? 'Evaluator' : 'Operator'}`]}</span>
          </p>
          <span className="sample-mark on-navy">{t.sample}</span>
          <span className="admin-tools">
            <button
              type="button"
              className="admin-lang"
              onClick={() => portal.setLocale(portal.locale === 'en' ? 'ur' : 'en')}
            >
              {publicCopy.otherLang}
            </button>
            <ThemeButton mode={portal.theme} resolved={portal.resolved} onTheme={portal.onTheme} t={publicCopy} />
            <button type="button" className="admin-btn admin-btn-brass" onClick={leave}>
              {t.signOut}
            </button>
          </span>
        </header>
        <div className="admin-stage">
          <p className="admin-banner">{t.previewNote}</p>
          <Outlet />
        </div>
      </div>
    </div>
  )
}
