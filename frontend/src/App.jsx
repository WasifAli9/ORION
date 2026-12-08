import { useContext, useEffect, useMemo, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AdminShell from './admin/AdminShell'
import StaffLogin from './admin/StaffLogin'
import Analytics from './admin/screens/Analytics'
import ConfidenceReport from './admin/screens/ConfidenceReport'
import ConversationLog from './admin/screens/ConversationLog'
import Dashboard from './admin/screens/Dashboard'
import Escalations from './admin/screens/Escalations'
import Evaluation from './admin/screens/Evaluation'
import KnowledgeBase from './admin/screens/KnowledgeBase'
import OperatorChat from './admin/screens/OperatorChat'
import ScorecardReview from './admin/screens/ScorecardReview'
import Settings from './admin/screens/Settings'
import Telephony from './admin/screens/Telephony'
import { canAccess } from './admin/nav'
import { PortalContext } from './admin/portal'
import { homeFor, readSession } from './admin/session'
import ChatWidget from './components/ChatWidget'
import HostPage from './components/HostPage'
import { applyTheme, readTheme, resolveDark, storeTheme, systemIsDark } from './theme'

function PublicSite() {
  const portal = useContext(PortalContext)
  return (
    <>
      <HostPage
        locale={portal.locale}
        onLocale={portal.setLocale}
        onOpenChat={() => portal.setOpen(true)}
        theme={portal.theme}
        resolved={portal.resolved}
        onTheme={portal.onTheme}
      />
      <ChatWidget
        locale={portal.locale}
        onLocale={portal.setLocale}
        open={portal.open}
        onOpenChange={portal.setOpen}
        presentation={portal.presentation}
        theme={portal.theme}
        resolved={portal.resolved}
        onTheme={portal.onTheme}
      />
    </>
  )
}

function RequireStaff() {
  const location = useLocation()
  const session = readSession()
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (!canAccess(session.role, location.pathname)) return <Navigate to={homeFor(session.role)} replace />
  return <AdminShell />
}

export default function App() {
  const [locale, setLocale] = useState('en')
  const [open, setOpen] = useState(false)
  const [theme, setTheme] = useState(readTheme)
  const [resolved, setResolved] = useState(() => (resolveDark(readTheme()) ? 'dark' : 'light'))
  const presentation = new URLSearchParams(window.location.search).get('presentation') === '1'

  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = locale === 'ur' ? 'rtl' : 'ltr'
  }, [locale])

  useEffect(() => {
    applyTheme(theme)
    storeTheme(theme)
    setResolved(resolveDark(theme) ? 'dark' : 'light')
    if (theme !== 'system') return undefined
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const sync = () => {
      applyTheme('system')
      setResolved(systemIsDark() ? 'dark' : 'light')
    }
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [theme])

  const portal = useMemo(
    () => ({
      locale,
      setLocale,
      theme,
      onTheme: setTheme,
      resolved,
      open,
      setOpen,
      presentation,
    }),
    [locale, theme, resolved, open, presentation],
  )

  return (
    <PortalContext.Provider value={portal}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PublicSite />} />
          <Route path="/login" element={<StaffLogin />} />
          <Route path="/admin" element={<RequireStaff />}>
            <Route index element={<Dashboard />} />
            <Route path="telephony" element={<Telephony />} />
            <Route path="logs" element={<ConversationLog />} />
            <Route path="escalations" element={<Escalations />} />
            <Route path="live" element={<OperatorChat />} />
            <Route path="knowledge" element={<KnowledgeBase />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="settings" element={<Settings />} />
            <Route path="evaluation" element={<Evaluation />} />
            <Route path="scorecards" element={<ScorecardReview />} />
            <Route path="confidence" element={<ConfidenceReport />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </PortalContext.Provider>
  )
}
