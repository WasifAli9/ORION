import { lazy, Suspense, useContext, useEffect, useMemo, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { canAccess } from './admin/nav'
import { PortalContext } from './admin/portal'
import { homeFor, readSession } from './admin/session'
import ChatWidget from './components/ChatWidget'
import HostPage from './components/HostPage'
import { applyTheme, readTheme, resolveDark, storeTheme, systemIsDark } from './theme'

const AdminShell = lazy(() => import('./admin/AdminShell'))
const StaffLogin = lazy(() => import('./admin/StaffLogin'))
const Analytics = lazy(() => import('./admin/screens/Analytics'))
const ConfidenceReport = lazy(() => import('./admin/screens/ConfidenceReport'))
const ConversationLog = lazy(() => import('./admin/screens/ConversationLog'))
const Dashboard = lazy(() => import('./admin/screens/Dashboard'))
const Escalations = lazy(() => import('./admin/screens/Escalations'))
const Evaluation = lazy(() => import('./admin/screens/Evaluation'))
const KnowledgeBase = lazy(() => import('./admin/screens/KnowledgeBase'))
const LiveSessions = lazy(() => import('./admin/screens/LiveSessions'))
const OperatorChat = lazy(() => import('./admin/screens/OperatorChat'))
const ScorecardReview = lazy(() => import('./admin/screens/ScorecardReview'))
const Settings = lazy(() => import('./admin/screens/Settings'))
const Team = lazy(() => import('./admin/screens/Team'))
const Telephony = lazy(() => import('./admin/screens/Telephony'))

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
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<PublicSite />} />
            <Route path="/login" element={<StaffLogin />} />
            <Route path="/admin" element={<RequireStaff />}>
              <Route index element={<Dashboard />} />
              <Route path="sessions" element={<LiveSessions />} />
              <Route path="telephony" element={<Telephony />} />
              <Route path="logs" element={<ConversationLog />} />
              <Route path="escalations" element={<Escalations />} />
              <Route path="live" element={<OperatorChat />} />
              <Route path="knowledge" element={<KnowledgeBase />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="team" element={<Team />} />
              <Route path="settings" element={<Settings />} />
              <Route path="evaluation" element={<Evaluation />} />
              <Route path="scorecards" element={<ScorecardReview />} />
              <Route path="confidence" element={<ConfidenceReport />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </PortalContext.Provider>
  )
}
