import { useEffect, useState } from 'react'
import { staffFetch } from '../api'
import { readSession } from '../session'
import { Drawer, EmptyState, PageHeader, StatusPill, when } from '../ui'
import { fill, useAdminCopy } from '../portal'

export default function Escalations() {
  const t = useAdminCopy()
  const session = readSession()
  const [cases, setCases] = useState([])
  const [openId, setOpenId] = useState(null)
  const [notice, setNotice] = useState('')
  const [note, setNote] = useState('')
  const [category, setCategory] = useState('resolved')
  const selected = cases.find((item) => item.id === openId)

  async function load() {
    const body = await staffFetch('/api/escalations')
    setCases(body.items || [])
  }

  useEffect(() => {
    load().catch((error) => setNotice(error.message))
  }, [])

  async function accept(id) {
    try {
      await staffFetch(`/api/escalations/${id}/accept`, { method: 'POST' })
      setNotice(t.youOwn)
      await load()
    } catch (error) {
      setNotice(error.message)
    }
  }

  async function resolve(id) {
    try {
      await staffFetch(`/api/escalations/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ category, note }),
      })
      setNote('')
      await load()
    } catch (error) {
      setNotice(error.message)
    }
  }

  async function attempt(id, result) {
    try {
      await staffFetch(`/api/escalations/${id}/attempts`, {
        method: 'POST',
        body: JSON.stringify({ result }),
      })
      await load()
    } catch (error) {
      setNotice(error.message)
    }
  }

  return (
    <div className="admin-stack">
      <PageHeader title={t.escTitle} body={t.escBody}>
        {notice ? <p role="status">{notice}</p> : null}
      </PageHeader>
      {cases.length === 0 ? (
        <EmptyState title={t.liveEmptyTitle} body={t.liveEmptyBody} />
      ) : (
        <div className="admin-cards">
          {cases.map((item) => (
            <article key={item.id} className={`admin-card ${item.priority === 'high' ? 'priority-high' : ''}`}>
              <div className="admin-row">
                <h2 className="admin-card-title">C-{item.id}</h2>
                <StatusPill tone={item.priority === 'high' ? 'critical' : 'warning'}>{t[item.priority] || item.priority}</StatusPill>
              </div>
              <p className="admin-muted">
                {when(item.created_at)} · {t[item.channel] || item.channel} · {t[item.trigger] || item.trigger}
              </p>
              {item.summary ? <p>{item.summary}</p> : null}
              <p>
                {t.status}: {item.phase === 'ai' ? t.agent : t[item.status] || item.status}
              </p>
              <p>{fill(t.attemptLeft, { n: item.attempts })}</p>
              <div className="admin-row">
                <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setOpenId(item.id)}>
                  {t.openCase}
                </button>
                <button
                  type="button"
                  className="admin-btn"
                  disabled={item.owner_email || !['pending', 'callback_scheduled'].includes(item.status)}
                  onClick={() => accept(item.id)}
                >
                  {t.accept}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      {selected ? (
        <Drawer title={`C-${selected.id}`} closeLabel={t.close} onClose={() => setOpenId(null)}>
          {selected.summary ? <p>{selected.summary}</p> : null}
          <p>
            {t.attempts}: {selected.attempts} / 3
          </p>
          {selected.phone ? (
            <p>
              {selected.phone} · {selected.preferred_time || t.none}
            </p>
          ) : null}
          {selected.attempts >= 3 ? <p>{t.unreachable}</p> : null}
          <label>
            {t.category || 'Category'}
            <input className="admin-input" value={category} onChange={(event) => setCategory(event.target.value)} />
          </label>
          <label>
            {t.note}
            <textarea className="admin-input" rows="3" value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          <div className="admin-row">
            <button
              type="button"
              className="admin-btn admin-btn-ghost"
              disabled={selected.owner_email !== session.email || !selected.phone || selected.attempts >= 3}
              onClick={() => attempt(selected.id, 'no_answer')}
            >
              {t.recordAttempt}
            </button>
            <button
              type="button"
              className="admin-btn"
              disabled={selected.owner_email !== session.email || selected.status === 'resolved' || !category.trim() || !note.trim()}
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
