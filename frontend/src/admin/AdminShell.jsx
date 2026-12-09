import { Suspense, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  ListChecks,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Phone,
  ScrollText,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react'
import { copy } from '../i18n'
import { NAV_ITEMS } from './nav'
import { useAdminCopy, usePortal } from './portal'
import { readSession, signOut, staffName } from './session'

const ICONS = {
  dashboard: LayoutDashboard,
  telephony: Phone,
  logs: ScrollText,
  escalations: ShieldAlert,
  live: MessageSquare,
  knowledge: BookOpen,
  analytics: BarChart3,
  settings: Settings,
  evaluation: ClipboardCheck,
  scorecards: ListChecks,
  confidence: Gauge,
}

export default function AdminShell() {
  const portal = usePortal()
  const t = useAdminCopy()
  const publicCopy = copy[portal.locale]
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const session = readSession()
  const person = session ? { name: session.name, email: session.email } : null
  const links = NAV_ITEMS.filter((item) => item.roles.includes(session?.role))

  function leave() {
    signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div className={`admin-root ${open ? 'nav-open' : ''}`} dir={publicCopy.dir} lang={portal.locale}>
      <button type="button" className="admin-backdrop" aria-label={t.closeMenu} onClick={() => setOpen(false)} />
      <aside className="admin-rail" aria-label={publicCopy.navLabel}>
        <div className="admin-brand">
          <span className="logo-plate">
            <img className="logo-plate-mark" src="/logo.webp" alt="ORION" />
          </span>
        </div>
        <nav className="admin-nav">
          {links.map((item) => {
            const Icon = ICONS[item.id] || LayoutDashboard
            return (
              <NavLink
                key={item.id}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `admin-link ${isActive ? 'is-active' : ''}`}
                onClick={() => setOpen(false)}
              >
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>{t[`nav${item.id[0].toUpperCase()}${item.id.slice(1)}`]}</span>
              </NavLink>
            )
          })}
        </nav>
      </aside>
      <div className="admin-main">
        <header className="admin-top">
          <button type="button" className="admin-menu" aria-label={t.menu} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
          <p className="admin-who">
            <span>{person ? staffName(person, portal.locale) : ''}</span>
            <span className="admin-muted-light">{t[`role${session?.role === 'administrator' ? 'Admin' : 'Operator'}`]}</span>
          </p>
          <span className="admin-tools">
            <button
              type="button"
              className="admin-lang"
              onClick={() => portal.setLocale(portal.locale === 'en' ? 'ur' : 'en')}
            >
              {publicCopy.otherLang}
            </button>
            <button type="button" className="admin-btn admin-btn-ghost" onClick={leave}>
              <LogOut size={16} aria-hidden="true" />
              {t.signOut}
            </button>
          </span>
        </header>
        <div className="admin-stage">
          <Suspense fallback={<div className="admin-skeleton" aria-hidden="true" />}>
            <Outlet />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
