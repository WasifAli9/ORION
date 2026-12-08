import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { IconChat, IconShield, IconUser } from '../components/Icons'
import ThemeButton from '../components/ThemeButton'
import { copy } from '../i18n'
import { canAccess } from './nav'
import { useAdminCopy, usePortal } from './portal'
import {
  SAMPLE_STAFF,
  completePasswordChange,
  homeFor,
  isLocked,
  readSession,
  signIn,
  staffName,
} from './session'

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
  const [changeEmail, setChangeEmail] = useState('')
  const [nextPassword, setNextPassword] = useState('')

  if (existing) return <Navigate to={homeFor(existing.role)} replace />

  function submit(event) {
    event.preventDefault()
    const result = signIn(email, password)
    if (result.ok) {
      const dest = location.state?.from
      const target = dest && canAccess(result.session.role, dest) ? dest : homeFor(result.session.role)
      navigate(target, { replace: true })
      return
    }
    if (result.reason === 'change') {
      setChangeEmail(result.email)
      setError('')
      return
    }
    setError(result.reason === 'locked' || isLocked(email.trim().toLowerCase()) ? t.locked : t.invalid)
  }

  function saveNext(event) {
    event.preventDefault()
    const result = completePasswordChange(changeEmail, nextPassword)
    if (!result.ok) {
      setError(result.reason === 'reuse' ? t.reusePassword : t.shortPassword)
      return
    }
    const session = readSession()
    navigate(homeFor(session.role), { replace: true })
  }

  return (
    <main className="login-split">
      <section className="login-pane">
        <form
          className="glass-card login-form rounded-card p-6 sm:p-8"
          onSubmit={changeEmail ? saveNext : submit}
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
          <h1 className="font-display text-3xl text-navy">{changeEmail ? t.changeTitle : t.loginTitle}</h1>
          {changeEmail ? <p className="mt-2 text-sm leading-6 text-ink">{t.changeBody}</p> : null}
          {error ? (
            <p className="mt-4 rounded-control border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-navy" role="alert">
              {error}
            </p>
          ) : null}
          {changeEmail ? (
            <label className="mt-5 block text-sm font-semibold text-navy">
              {t.newPassword}
              <input
                className="admin-input mt-1"
                type="password"
                autoComplete="new-password"
                value={nextPassword}
                onChange={(event) => setNextPassword(event.target.value)}
                required
              />
            </label>
          ) : (
            <>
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
            </>
          )}
          <button type="submit" className="login-submit mt-6 w-full rounded-control px-4 py-3">
            {changeEmail ? t.savePassword : t.signIn}
          </button>
          <p className="mt-4 text-sm leading-6 text-ink">{t.forgot}</p>
          {changeEmail ? null : (
            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-brass-ink">{t.sampleStaff}</p>
              <ul className="mt-2 space-y-2">
                {SAMPLE_STAFF.map((staff) => (
                  <li key={staff.email} className="flex items-center justify-between gap-2 text-sm text-navy">
                    <span className="min-w-0 break-words">
                      {staffName(staff, locale)}
                      <span className="block text-xs text-ink">
                        {staff.email}
                        <br />
                        {staff.password}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="admin-btn admin-btn-ghost"
                      onClick={() => {
                        setEmail(staff.email)
                        setPassword(staff.password)
                        setError('')
                      }}
                    >
                      {t.useSample}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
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
