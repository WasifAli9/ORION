import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { IconChat, IconShield, IconUser } from '../components/Icons'
import ThemeButton from '../components/ThemeButton'
import { copy } from '../i18n'
import { canAccess } from './nav'
import { useAdminCopy, usePortal } from './portal'
import { staffLogin } from './api'
import { homeFor, readSession, saveStaffSession } from './session'

export default function StaffLogin() {
  const { locale, setLocale, theme, resolved, onTheme } = usePortal()
  const t = useAdminCopy()
  const publicCopy = copy[locale]
  const navigate = useNavigate()
  const location = useLocation()
  const existing = readSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (existing) return <Navigate to={homeFor(existing.role)} replace />

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await staffLogin(email, password)
      saveStaffSession(result)
      const dest = location.state?.from
      const target = dest && canAccess(result.role, dest) ? dest : homeFor(result.role)
      navigate(target, { replace: true })
    } catch {
      setError(t.invalid)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login-split">
      <section className="login-pane">
        <form
          className="glass-card login-form rounded-card p-6 sm:p-8"
          onSubmit={submit}
        >
          <div className="mb-5 flex items-center justify-between gap-3">
            <span className="logo-plate">
              <img className="logo-plate-mark" src="/logo.webp" alt="ORION" />
            </span>
            <span className="flex items-center gap-2">
              <button
                type="button"
                className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-navy"
                onClick={() => setLocale(locale === 'en' ? 'ur' : 'en')}
              >
                {publicCopy.otherLang}
              </button>
              <ThemeButton mode={theme} resolved={resolved} onTheme={onTheme} t={publicCopy} />
            </span>
          </div>
          <h1 className="font-display text-3xl text-navy">{t.loginTitle}</h1>
          {error ? (
            <p className="mt-4 rounded-control border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-navy" role="alert">
              {error}
            </p>
          ) : null}
          <label className="mt-5 block text-sm font-semibold text-navy">
            {t.email}
            <input
              className="admin-input mt-1"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label className="mt-4 block text-sm font-semibold text-navy">
            {t.password}
            <input
              className="admin-input mt-1"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          <button type="submit" className="login-submit mt-6 w-full rounded-control px-4 py-3" disabled={busy}>
            {t.signIn}
          </button>
          <Link className="mt-5 inline-block py-1 text-sm font-semibold text-navy underline" to="/">
            {t.backHome}
          </Link>
        </form>
      </section>
      <aside className="login-story">
          <span className="logo-plate login-story-logo">
            <img className="logo-plate-mark" src="/logo.webp" alt="" />
          </span>
          <h2 className="login-story-title font-display">
            {t.storyTitle}
            <span className="login-story-accent">{t.storyAccent}</span>
          </h2>
          <p className="login-story-body">{t.storyBody}</p>
          <ul className="login-points">
            <li className="login-point">
              <span className="login-point-icon"><IconChat /></span>
              <span>
                <strong>{t.story1Title}</strong>
                <span>{t.story1Body}</span>
              </span>
            </li>
            <li className="login-point">
              <span className="login-point-icon"><IconShield /></span>
              <span>
                <strong>{t.story2Title}</strong>
                <span>{t.story2Body}</span>
              </span>
            </li>
            <li className="login-point">
              <span className="login-point-icon"><IconUser /></span>
              <span>
                <strong>{t.story3Title}</strong>
                <span>{t.story3Body}</span>
              </span>
            </li>
          </ul>
      </aside>
    </main>
  )
}
