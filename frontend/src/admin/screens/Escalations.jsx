import { useState } from 'react'
import { ESCALATIONS, cloneSample } from '../sampleData'
import { readSession } from '../session'
import { Drawer, StatusPill, sampleLine } from '../ui'
import { fill, localize, useAdminCopy, usePortal } from '../portal'

export default function Escalations() {
  const t = useAdminCopy()
  const { locale } = usePortal()
  const session = readSession()
  const [cases, setCases] = useState(() => cloneSample(ESCALATIONS))
  const [openId, setOpenId] = useState('')
  const [notice, setNotice] = useState('')
  const selected = cases.find((item) => item.id === openId)

  function accept(id) {
    setCases((rows) =>
      rows.map((row) => {
        if (row.id !== id) return row
        if (row.owner && row.owner !== session.email) return row
        return { ...row, owner: session.email, status: 'accepted' }
      }),
    )
    const current = cases.find((row) => row.id === id)
    setNotice(current?.owner && current.owner !== session.email ? t.taken : t.youOwn)
  }

  function resolve(id) {
    setCases((rows) => rows.map((row) => (row.id === id ? { ...row, status: 'resolved' } : row)))
  }

  function attempt(id) {
    setCases((rows) =>
      rows.map((row) => {
        if (row.id !== id || row.attempts >= 3) return row
        const attempts = row.attempts + 1
        return { ...row, attempts, status: attempts >= 3 ? 'unreachable' : row.status }
      }),
    )
  }

  return (
    <div className="admin-stack">
      <header className="admin-card">
        <h1>{t.escTitle}</h1>
        <p className="admin-muted">{t.escBody}</p>
        {notice ? <p role="status">{notice}</p> : null}
      </header>
      <div className="admin-cards">
        {cases.map((item) => (
          <article key={item.id} className={`admin-card ${item.priority === 'high' ? 'priority-high' : ''}`}>
            <div className="admin-row">
              <h2 className="admin-card-title">{item.ref}</h2>
              <StatusPill tone={item.priority === 'high' ? 'critical' : 'warning'}>{t[item.priority]}</StatusPill>
            </div>
            <p className="admin-muted">
              {item.at} · {t[item.channel]} · {t[item.trigger]}
            </p>
            <p>{localize(item.summary, locale)}</p>
            <p>
              {t.status}: {t[item.status] || item.status}
            </p>
            <p>{fill(t.attemptLeft, { n: item.attempts })}</p>
            <div className="admin-row">
              <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setOpenId(item.id)}>
                {t.openCase}
              </button>
              <button
                type="button"
                className="admin-btn"
                disabled={item.status === 'resolved' || item.status === 'unreachable' || (item.owner && item.owner !== session.email)}
                onClick={() => accept(item.id)}
              >
                {t.accept}
              </button>
            </div>
          </article>
        ))}
      </div>
      {selected ? (
        <Drawer title={selected.ref} closeLabel={t.close} onClose={() => setOpenId('')}>
          <p className="admin-muted">{sampleLine(t, 1)}</p>
          <p>{localize(selected.summary, locale)}</p>
          <p>
            {t.attempts}: {selected.attempts} / 3
          </p>
          {selected.attempts >= 3 ? <p>{t.unreachable}</p> : null}
          <div className="admin-row">
            <button
              type="button"
              className="admin-btn admin-btn-ghost"
              disabled={selected.owner !== session.email || selected.attempts >= 3 || selected.channel !== 'phone'}
              onClick={() => attempt(selected.id)}
            >
              {t.recordAttempt}
            </button>
            <button
              type="button"
              className="admin-btn"
              disabled={selected.owner !== session.email || selected.status === 'resolved'}
              onClick={() => resolve(selected.id)}
            >
              {t.resolve}
            </button>
          </div>
        </Drawer>
      ) : null}
    </div>
  )
}
