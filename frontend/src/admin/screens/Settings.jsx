import { useEffect, useState } from 'react'
import { staffFetch } from '../api'
import { directory, markPasswordReset, readSession, saveStaffAccount, setStaffActive, staffName } from '../session'
import { ConfirmDialog, PageHeader, StatusPill } from '../ui'
import { fill, useAdminCopy, usePortal } from '../portal'

const TABS = ['prompt', 'rules', 'policy', 'widget', 'voice', 'retention', 'staff', 'history']

const DEFAULT_PROMPT =
  'You are ORION, an AI assistant for one business. Answer only from active documents. If you cannot confirm an answer, say so and offer a person.'

export default function Settings() {
  const t = useAdminCopy()
  const { locale } = usePortal()
  const session = readSession()
  const [tab, setTab] = useState('prompt')
  const [notice, setNotice] = useState('')
  const [history, setHistory] = useState([])
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT)
  const [rules, setRules] = useState({
    askHuman: true,
    negative: 3,
    unresolved: 2,
    verifyFail: true,
    wait: 120,
    idle: 30,
  })
  const [policy, setPolicy] = useState({ retries: 1, score: 0.55 })
  const [widget, setWidget] = useState({
    title: 'ORION',
    greeting: 'You are talking to ORION, an AI assistant.',
    domains: 'sample.orion',
  })
  const [voice, setVoice] = useState({
    greeting: 'You are speaking with ORION, an AI assistant.',
    tts: 'en',
    lang: 'en',
    silence: 8,
  })
  const [retention, setRetention] = useState({ days: 90, recording: true, inactivity: 30 })
  const [staff, setStaff] = useState(() => directory())
  const [draft, setDraft] = useState({ name: '', email: '', role: 'operator', password: '' })
  const [deactivateEmail, setDeactivateEmail] = useState('')

  function remember(label) {
    setHistory((rows) => [{ id: `${Date.now()}`, label, at: new Date().toLocaleString(locale) }, ...rows])
    setNotice(t.saved)
  }

  useEffect(() => {
    staffFetch('/api/settings')
      .then((body) =>
        setRules((current) => ({
          ...current,
          negative: body.negative_streak,
          unresolved: body.unresolved_limit,
          wait: body.wait_seconds,
          idle: body.idle_minutes,
        })),
      )
      .catch(() => {})
  }, [])

  function refreshStaff() {
    setStaff(directory())
  }

  const labels = {
    prompt: t.tabPrompt,
    rules: t.tabRules,
    policy: t.tabPolicy,
    widget: t.tabWidget,
    voice: t.tabVoice,
    retention: t.tabRetention,
    staff: t.tabStaff,
    history: t.tabHistory,
  }

  return (
    <div className="admin-stack">
      <PageHeader title={t.settingsTitle}>
        {notice ? <p role="status">{notice}</p> : null}
        <div className="admin-tabs" role="tablist">
          {TABS.map((id) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'is-on' : ''} onClick={() => setTab(id)}>
              {labels[id]}
            </button>
          ))}
        </div>
      </PageHeader>
      {tab === 'prompt' ? (
        <form
          className="admin-card"
          onSubmit={(event) => {
            event.preventDefault()
            remember(t.tabPrompt)
          }}
        >
          <p className="admin-muted">{t.promptHint}</p>
          <textarea className="admin-input" aria-label={t.tabPrompt} rows="8" maxLength="8000" value={prompt} onChange={(event) => setPrompt(event.target.value)} />
          <p className="admin-muted">{fill(t.chars, { n: prompt.length })}</p>
          <button type="submit" className="admin-btn">{t.save}</button>
        </form>
      ) : null}
      {tab === 'rules' ? (
        <form
          className="admin-card"
          onSubmit={(event) => {
            event.preventDefault()
            staffFetch('/api/settings', {
              method: 'POST',
              body: JSON.stringify({
                unresolved_limit: rules.unresolved,
                wait_seconds: rules.wait,
                idle_minutes: rules.idle,
                negative_streak: rules.negative,
              }),
            })
              .then(() => remember(t.tabRules))
              .catch((error) => setNotice(error.message))
          }}
        >
          <label className="admin-check">
            <input type="checkbox" checked={rules.askHuman} onChange={(event) => setRules({ ...rules, askHuman: event.target.checked })} />
            {t.askHuman}
          </label>
          <label>
            {t.negativeStreak}
            <input className="admin-input" type="number" min="2" max="5" value={rules.negative} onChange={(event) => setRules({ ...rules, negative: Number(event.target.value) })} />
          </label>
          <p className="admin-muted">{t.streakHint}</p>
          <label>
            {t.unresolvedStreak}
            <input className="admin-input" type="number" min="2" max="5" value={rules.unresolved} onChange={(event) => setRules({ ...rules, unresolved: Number(event.target.value) })} />
          </label>
          <label className="admin-check">
            <input type="checkbox" checked={rules.verifyFail} onChange={(event) => setRules({ ...rules, verifyFail: event.target.checked })} />
            {t.verifyFail}
          </label>
          <label>
            {t.waitLimit}
            <input className="admin-input" type="number" min="30" max="600" value={rules.wait} onChange={(event) => setRules({ ...rules, wait: Number(event.target.value) })} />
          </label>
          <label>
            {t.inactivity}
            <input className="admin-input" type="number" min="10" max="60" value={rules.idle} onChange={(event) => setRules({ ...rules, idle: Number(event.target.value) })} />
          </label>
          <p className="admin-muted">{t.waitHint}</p>
          <button type="submit" className="admin-btn">{t.save}</button>
        </form>
      ) : null}
      {tab === 'policy' ? (
        <form
          className="admin-card"
          onSubmit={(event) => {
            event.preventDefault()
            remember(t.tabPolicy)
          }}
        >
          <label>
            {t.retryLimit}
            <input className="admin-input" type="number" min="0" max="2" value={policy.retries} onChange={(event) => setPolicy({ ...policy, retries: Number(event.target.value) })} />
          </label>
          <p className="admin-muted">{t.retryHint}</p>
          <label>
            {t.minScore}
            <input className="admin-input" type="number" min="0" max="1" step="0.05" value={policy.score} onChange={(event) => setPolicy({ ...policy, score: Number(event.target.value) })} />
          </label>
          <p className="admin-muted">{t.scoreHint}</p>
          <button type="submit" className="admin-btn">{t.save}</button>
        </form>
      ) : null}
      {tab === 'widget' ? (
        <form
          className="admin-card"
          onSubmit={(event) => {
            event.preventDefault()
            remember(t.tabWidget)
          }}
        >
          <label>
            {t.widgetTitle}
            <input className="admin-input" value={widget.title} onChange={(event) => setWidget({ ...widget, title: event.target.value })} />
          </label>
          <label>
            {t.widgetGreeting}
            <textarea className="admin-input" rows="3" value={widget.greeting} onChange={(event) => setWidget({ ...widget, greeting: event.target.value })} />
          </label>
          <label>
            {t.domains}
            <input className="admin-input" value={widget.domains} onChange={(event) => setWidget({ ...widget, domains: event.target.value })} />
          </label>
          <p className="admin-muted">{t.embed}</p>
          <pre className="admin-code">{`<script src="https://sample.invalid/orion/widget.js" data-title="${widget.title}" data-domains="${widget.domains}"></script>`}</pre>
          <button type="submit" className="admin-btn">{t.save}</button>
        </form>
      ) : null}
      {tab === 'voice' ? (
        <form
          className="admin-card"
          onSubmit={(event) => {
            event.preventDefault()
            remember(t.tabVoice)
          }}
        >
          <label>
            {t.voiceGreeting}
            <textarea className="admin-input" rows="3" value={voice.greeting} onChange={(event) => setVoice({ ...voice, greeting: event.target.value })} />
          </label>
          <label>
            {t.tts}
            <select className="admin-input" value={voice.tts} onChange={(event) => setVoice({ ...voice, tts: event.target.value })}>
              <option value="en">{t.voiceA}</option>
              <option value="ur">{t.voiceB}</option>
            </select>
          </label>
          <label>
            {t.defaultLang}
            <select className="admin-input" value={voice.lang} onChange={(event) => setVoice({ ...voice, lang: event.target.value })}>
              <option value="en">{t.langEn}</option>
              <option value="ur">{t.langUr}</option>
            </select>
          </label>
          <label>
            {t.silence}
            <input className="admin-input" type="number" min="5" max="30" value={voice.silence} onChange={(event) => setVoice({ ...voice, silence: Number(event.target.value) })} />
          </label>
          <p className="admin-muted">{t.silenceHint}</p>
          <button type="submit" className="admin-btn">{t.save}</button>
        </form>
      ) : null}
      {tab === 'retention' ? (
        <form
          className="admin-card"
          onSubmit={(event) => {
            event.preventDefault()
            remember(t.tabRetention)
          }}
        >
          <label>
            {t.retentionDays}
            <input className="admin-input" type="number" min="7" max="365" value={retention.days} onChange={(event) => setRetention({ ...retention, days: Number(event.target.value) })} />
          </label>
          <p className="admin-muted">{t.retentionHint}</p>
          <label className="admin-check">
            <input type="checkbox" checked={retention.recording} onChange={(event) => setRetention({ ...retention, recording: event.target.checked })} />
            {t.recording}
          </label>
          <label>
            {t.inactivity}
            <input className="admin-input" type="number" min="10" max="60" value={retention.inactivity} onChange={(event) => setRetention({ ...retention, inactivity: Number(event.target.value) })} />
          </label>
          <p className="admin-muted">{t.inactivityHint}</p>
          <button type="submit" className="admin-btn">{t.save}</button>
        </form>
      ) : null}
      {tab === 'staff' ? (
        <section className="admin-card">
          <form
            className="admin-filters"
            onSubmit={(event) => {
              event.preventDefault()
              const email = draft.email.trim().toLowerCase()
              if (directory().some((account) => account.email === email)) {
                setNotice(t.emailInvalid)
                return
              }
              const result = saveStaffAccount(draft)
              if (!result.ok) {
                setNotice(result.reason === 'short' ? t.shortPassword : t.emailInvalid)
                return
              }
              setDraft({ name: '', email: '', role: 'operator', password: '' })
              refreshStaff()
              remember(t.createStaff)
            }}
          >
            <h2 className="admin-card-title">{t.createStaff}</h2>
            <label>
              {t.name}
              <input className="admin-input" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} required />
            </label>
            <label>
              {t.email}
              <input className="admin-input" type="email" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} required />
            </label>
            <label>
              {t.role}
              <select className="admin-input" value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value })}>
                <option value="operator">{t.roleOperator}</option>
                <option value="administrator">{t.roleAdmin}</option>
              </select>
            </label>
            <label>
              {t.accountPassword}
              <input className="admin-input" type="password" value={draft.password} onChange={(event) => setDraft({ ...draft, password: event.target.value })} required />
            </label>
            <button type="submit" className="admin-btn">{t.createStaff}</button>
          </form>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{t.name}</th>
                  <th>{t.email}</th>
                  <th>{t.role}</th>
                  <th>{t.status}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {staff.map((account) => (
                  <tr key={account.email}>
                    <td>{staffName(account, locale)}</td>
                    <td>{account.email}</td>
                    <td>
                      <select
                        className="admin-input"
                        value={account.role}
                        aria-label={t.role}
                        onChange={(event) => {
                          saveStaffAccount({ ...account, name: staffName(account, 'en'), role: event.target.value, password: 'unchanged' })
                          refreshStaff()
                          if (event.target.value && session?.email === account.email) window.location.assign('/admin')
                        }}
                      >
                        <option value="operator">{t.roleOperator}</option>
                        <option value="administrator">{t.roleAdmin}</option>
                      </select>
                    </td>
                    <td>
                      <StatusPill tone={account.active ? 'success' : 'warning'}>{account.active ? t.activeLabel : t.inactiveLabel}</StatusPill>
                    </td>
                    <td className="admin-row">
                      <button
                        type="button"
                        className="admin-btn admin-btn-ghost"
                        onClick={() => {
                          markPasswordReset(account.email)
                          setNotice(t.resetDone)
                          remember(t.resetPassword)
                        }}
                      >
                        {t.resetPassword}
                      </button>
                      {account.active ? (
                        <button type="button" className="admin-btn admin-btn-danger" onClick={() => setDeactivateEmail(account.email)}>
                          {t.deactivate}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="admin-btn"
                          onClick={() => {
                            setStaffActive(account.email, true)
                            refreshStaff()
                          }}
                        >
                          {t.reactivate}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      {tab === 'history' ? (
        <section className="admin-card">
          {history.length === 0 ? <p className="admin-muted">{t.historyEmpty}</p> : null}
          <ul className="admin-list">
            {history.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>{item.label}</strong>
                  <span className="admin-muted">
                    {item.at} · {t.changedBy}
                  </span>
                </span>
                <button
                  type="button"
                  className="admin-btn admin-btn-ghost"
                  onClick={() => {
                    setNotice(t.saved)
                  }}
                >
                  {t.restore}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {deactivateEmail ? (
        <ConfirmDialog
          title={t.deactivateTitle}
          body={t.deactivateBody}
          confirmLabel={t.deactivate}
          cancelLabel={t.cancel}
          danger
          onClose={() => setDeactivateEmail('')}
          onConfirm={() => {
            const result = setStaffActive(deactivateEmail, false)
            setDeactivateEmail('')
            if (!result.ok) {
              setNotice(t.lastAdmin)
              return
            }
            if (!readSession()) {
              window.location.assign('/login')
              return
            }
            refreshStaff()
          }}
        />
      ) : null}
    </div>
  )
}
