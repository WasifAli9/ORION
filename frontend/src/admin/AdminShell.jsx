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
import ThemeButton from '../components/ThemeButton'
import { copy } from '../i18n'
import { NAV_ITEMS } from './nav'
import { useAdminCopy, usePortal } from './portal'
import { readSession, signOut, staffName } from './session'
import { IconButton } from './ui'
import useEscalationAlerts from './useEscalationAlerts'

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
  const alerts = useEscalationAlerts()

  function leave() {
    signOut()
    navigate('/login', { replace: true })
  }

  function badgeFor(id) {
    if (id === 'escalations' && alerts.pendingCount > 0) {
      return { count: alerts.pendingCount, label: t.navPendingBadge.replace('{n}', String(alerts.pendingCount)) }
    }
    if (id === 'live' && alerts.liveCount > 0) {
      return { count: alerts.liveCount, label: t.navLiveBadge.replace('{n}', String(alerts.liveCount)) }
    }
    return null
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
            const badge = badgeFor(item.id)
            return (
              <NavLink
                key={item.id}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `admin-link ${isActive ? 'is-active' : ''}`}
                onClick={() => setOpen(false)}
              >
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                <span className="admin-link-label">{t[`nav${item.id[0].toUpperCase()}${item.id.slice(1)}`]}</span>
                {badge ? (
                  <span className="admin-nav-badge" aria-label={badge.label}>
                    {badge.count > 99 ? '99+' : badge.count}
                  </span>
                ) : null}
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
            <ThemeButton mode={portal.theme} resolved={portal.resolved} onTheme={portal.onTheme} t={publicCopy} />
            <IconButton icon={LogOut} label={t.signOut} onClick={leave} />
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
