import { Suspense, useMemo, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Phone,
  Radio,
  ScrollText,
  ShieldAlert,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react'
import ThemeButton from '../components/ThemeButton'
import { copy } from '../i18n'
import { NAV_ITEMS, NAV_SECTIONS, navLabelKey } from './nav'
import { useAdminCopy, usePortal } from './portal'
import { readSession, signOut, staffName } from './session'
import { IconButton } from './ui'
import useEscalationAlerts from './useEscalationAlerts'

const ICONS = {
  dashboard: LayoutDashboard,
  sessions: Radio,
  telephony: Phone,
  logs: ScrollText,
  escalations: ShieldAlert,
  live: MessageSquare,
  knowledge: BookOpen,
  analytics: BarChart3,
  team: Users,
  settings: SlidersHorizontal,
  evaluation: Activity,
  scorecards: ClipboardCheck,
  confidence: Gauge,
}

function initials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'OR'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function NavItem({ item, t, badge, onNavigate }) {
  const Icon = ICONS[item.id] || LayoutDashboard
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) => `admin-link ${isActive ? 'is-active' : ''}`}
      onClick={onNavigate}
    >
      <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      <span className="admin-link-label">{t[navLabelKey(item.id)]}</span>
      {badge ? (
        <span className="admin-nav-badge" aria-label={badge.label}>
          {badge.count > 99 ? '99+' : badge.count}
        </span>
      ) : null}
    </NavLink>
  )
}

export default function AdminShell() {
  const portal = usePortal()
  const t = useAdminCopy()
  const publicCopy = copy[portal.locale]
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const session = readSession()
  const person = session ? { name: session.name, email: session.email } : null
  const displayName = person ? staffName(person, portal.locale) : ''
  const roleLabel = t[`role${session?.role === 'administrator' ? 'Admin' : 'Operator'}`]
  const alerts = useEscalationAlerts()

  const links = useMemo(
    () => NAV_ITEMS.filter((item) => item.roles.includes(session?.role)),
    [session?.role],
  )
  const sections = useMemo(
    () =>
      NAV_SECTIONS.map((section) => ({
        ...section,
        items: links.filter((item) => item.section === section.id),
      })).filter((section) => section.items.length > 0),
    [links],
  )
  const footerLinks = links.filter((item) => item.section === 'footer')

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

  function closeNav() {
    setOpen(false)
  }

  return (
    <div className={`admin-root ${open ? 'nav-open' : ''}`} dir={publicCopy.dir} lang={portal.locale}>
      <button type="button" className="admin-backdrop" aria-label={t.closeMenu} onClick={closeNav} />
      <aside className="admin-rail" aria-label={publicCopy.navLabel}>
        <div className="admin-brand">
          <span className="logo-plate">
            <img className="logo-plate-mark" src="/logo.webp" alt="ORION" />
          </span>
          <div className="admin-brand-copy">
            <strong>ORION</strong>
          </div>
        </div>

        <nav className="admin-nav">
          {sections.map((section) => (
            <div key={section.id} className="admin-nav-section">
              <p className="admin-nav-heading">{t[section.labelKey]}</p>
              <div className="admin-nav-group">
                {section.items.map((item) => (
                  <NavItem key={item.id} item={item} t={t} badge={badgeFor(item.id)} onNavigate={closeNav} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="admin-rail-foot">
          {footerLinks.map((item) => (
            <NavItem key={item.id} item={item} t={t} badge={null} onNavigate={closeNav} />
          ))}
          <div className="admin-user-card">
            <span className="admin-user-mark" aria-hidden="true">
              {initials(displayName)}
            </span>
            <span className="admin-user-copy">
              <strong>{displayName}</strong>
              <span>{roleLabel}</span>
            </span>
            <IconButton icon={LogOut} label={t.signOut} onClick={leave} />
          </div>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-top">
          <button type="button" className="admin-menu" aria-label={t.menu} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
          <p className="admin-who">
            <span>{displayName}</span>
            <span className="admin-muted-light">{roleLabel}</span>
          </p>
          <span className="admin-tools">
            <ThemeButton mode={portal.theme} resolved={portal.resolved} onTheme={portal.onTheme} t={publicCopy} />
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
