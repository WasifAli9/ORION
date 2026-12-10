import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  Clock3,
  Eye,
  Globe2,
  MessageSquare,
  Phone,
  ShieldAlert,
  UserCheck,
} from 'lucide-react'
import { staffFetch } from '../api'
import { caseStage, isClosed, needsAccept, stageTone, withStaff } from '../escalationState'
import { readSession } from '../session'
import { Drawer, EmptyState, IconButton, PageHeader, StatusPill, when } from '../ui'
import { fill, useAdminCopy } from '../portal'

export default function Escalations() {
  const t = useAdminCopy()
  const session = readSession()
  const [cases, setCases] = useState([])
  const [filter, setFilter] = useState('needs')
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

  const counts = useMemo(() => {
    const needs = cases.filter(needsAccept)
    const mine = cases.filter((item) => withStaff(item) && item.owner_email === session?.email)
    const open = cases.filter((item) => !isClosed(item))
    return { needs: needs.length, mine: mine.length, open: open.length, all: cases.length }
  }, [cases, session?.email])

  const visible = useMemo(() => {
    if (filter === 'needs') return cases.filter(needsAccept)
    if (filter === 'mine') return cases.filter((item) => withStaff(item) && item.owner_email === session?.email)
    if (filter === 'open') return cases.filter((item) => !isClosed(item))
    return cases
  }, [cases, filter, session?.email])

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

  function nextStepLabel(item) {
    const stage = caseStage(item)
    if (stage === 'needs_accept') return t.escNextStepAccept
    if (stage === 'with_staff') {
      return item.owner_email === session?.email ? t.escNextStepChat : fill(t.ownedBy, { email: item.owner_email })
    }
    if (stage === 'closed') return t.escNextStepDone
    return t.escNextStepResolve
  }

  const emptyBody =
    filter === 'needs' ? t.escEmptyNeeds : filter === 'mine' ? t.escEmptyMine : t.liveEmptyBody

  return (
    <div className="admin-stack">
      <PageHeader title={t.escTitle} body={t.escBody}>
        {notice ? (
          <p className="esc-notice" role="status">
            {notice}
          </p>
        ) : null}
      </PageHeader>

      <section className="admin-card esc-flow" aria-label={t.escFlowTitle}>
        <h2 className="admin-card-title">{t.escFlowTitle}</h2>
        <ol className="esc-flow-steps">
          <li>
            <span>1</span>
            <div>
              <strong>{t.nextAccept}</strong>
              <p className="admin-muted">{t.opsTabNeedsAccept}</p>
            </div>
          </li>
          <li>
            <span>2</span>
            <div>
              <strong>{t.nextChat}</strong>
              <p className="admin-muted">{t.openLiveForCase}</p>
            </div>
          </li>
          <li>
            <span>3</span>
            <div>
              <strong>{t.nextResolve}</strong>
              <p className="admin-muted">{t.resolve}</p>
            </div>
          </li>
        </ol>
      </section>

      <div className="ops-tabs esc-filters" role="tablist" aria-label={t.escTitle}>
        <button type="button" role="tab" aria-selected={filter === 'needs'} className={filter === 'needs' ? 'is-on' : ''} onClick={() => setFilter('needs')}>
          {t.escTabNeeds} ({counts.needs})
        </button>
        <button type="button" role="tab" aria-selected={filter === 'mine'} className={filter === 'mine' ? 'is-on' : ''} onClick={() => setFilter('mine')}>
          {t.escTabMine} ({counts.mine})
        </button>
        <button type="button" role="tab" aria-selected={filter === 'open'} className={filter === 'open' ? 'is-on' : ''} onClick={() => setFilter('open')}>
          {t.escTabOpen} ({counts.open})
        </button>
        <button type="button" role="tab" aria-selected={filter === 'all'} className={filter === 'all' ? 'is-on' : ''} onClick={() => setFilter('all')}>
          {t.escTabAll} ({counts.all})
        </button>
      </div>

      {visible.length === 0 ? (
        <EmptyState title={t.liveEmptyTitle} body={emptyBody} />
      ) : (
        <div className="esc-grid">
          {visible.map((item) => {
            const stage = caseStage(item)
            const waiting = needsAccept(item)
            const mine = item.owner_email === session?.email
            return (
              <article
                key={item.id}
                className={`esc-card${waiting ? ' is-needs-accept' : ''}${mine && withStaff(item) ? ' is-mine' : ''}${item.priority === 'high' ? ' is-high' : ''}`}
              >
                <header className="esc-card-head">
                  <div className="esc-card-id">
                    <span className="esc-card-mark" aria-hidden="true">
                      <ShieldAlert size={18} strokeWidth={1.85} />
                    </span>
                    <div>
                      <h2 className="esc-card-title">C-{item.id}</h2>
                      <p className="esc-card-meta">
                        <Clock3 size={13} aria-hidden="true" />
                        <span>{when(item.created_at)}</span>
                      </p>
                    </div>
                  </div>
                  <div className="esc-card-badges">
                    <StatusPill tone={stageTone(stage)}>{t[stage] || stage}</StatusPill>
                    <StatusPill tone={item.priority === 'high' ? 'critical' : 'warning'}>{t[item.priority] || item.priority}</StatusPill>
                  </div>
                </header>

                <div className="esc-card-facts">
                  <span>
                    <Globe2 size={13} aria-hidden="true" />
                    {t[item.channel] || item.channel}
                  </span>
                  <span>{t[item.trigger] || item.trigger}</span>
                </div>

                {item.summary ? <p className="esc-card-summary">{item.summary}</p> : null}

                <div className={`esc-card-next${waiting ? ' is-urgent' : ''}`}>
                  <p>{nextStepLabel(item)}</p>
                  <span className="admin-muted">
                    {item.owner_email ? fill(t.ownedBy, { email: item.owner_email }) : t.unassigned}
                    {item.phone ? ` · ${fill(t.attemptLeft, { n: item.attempts })}` : ''}
                  </span>
                </div>

                <footer className="esc-card-actions">
                  <button type="button" className="admin-btn is-ghost esc-action" onClick={() => setOpenId(item.id)}>
                    <Eye size={15} strokeWidth={1.85} aria-hidden="true" />
                    {t.openCase}
                  </button>
                  {waiting ? (
                    <button type="button" className="admin-btn esc-action" onClick={() => accept(item.id)}>
                      <UserCheck size={15} strokeWidth={1.85} aria-hidden="true" />
                      {t.accept}
                    </button>
                  ) : null}
                  {mine && withStaff(item) ? (
                    <Link className="admin-btn esc-action" to="/admin/live">
                      <MessageSquare size={15} strokeWidth={1.85} aria-hidden="true" />
                      {t.openLiveForCase}
                    </Link>
                  ) : null}
                </footer>
              </article>
            )
          })}
        </div>
      )}

      {selected ? (
        <Drawer title={`C-${selected.id}`} closeLabel={t.close} onClose={() => setOpenId(null)}>
          <p className="esc-next-step">{nextStepLabel(selected)}</p>
          {selected.summary ? <p className="esc-card-summary">{selected.summary}</p> : null}
          <p>
            {t.status}: {t[caseStage(selected)] || t[selected.status] || selected.status}
          </p>
          <p>
            {t.attempts}: {selected.attempts} / 3
          </p>
          {selected.phone ? (
            <p>
              {selected.phone} · {selected.preferred_time || t.none}
            </p>
          ) : null}
          {selected.attempts >= 3 ? <p>{t.unreachable}</p> : null}
          {needsAccept(selected) ? (
            <div className="admin-row">
              <button type="button" className="admin-btn" onClick={() => accept(selected.id)}>
                {t.acceptAndOpen}
              </button>
            </div>
          ) : null}
          {selected.owner_email === session.email && withStaff(selected) ? (
            <>
              <Link className="admin-btn" to="/admin/live">
                {t.openLiveForCase}
              </Link>
              <label>
                {t.category || 'Category'}
                <input className="admin-input" value={category} onChange={(event) => setCategory(event.target.value)} />
              </label>
              <label>
                {t.note}
                <textarea className="admin-input" rows="3" value={note} onChange={(event) => setNote(event.target.value)} />
              </label>
              <div className="admin-row">
                <IconButton
                  icon={Phone}
                  label={t.recordAttempt}
                  disabled={!selected.phone || selected.attempts >= 3}
                  onClick={() => attempt(selected.id, 'no_answer')}
                />
                <IconButton
                  icon={CheckCircle2}
                  label={t.resolve}
                  tone="primary"
                  disabled={selected.status === 'resolved' || !category.trim() || !note.trim()}
                  onClick={() => resolve(selected.id)}
                />
              </div>
              <p className="admin-muted">{t.escNextStepResolve}</p>
            </>
          ) : null}
        </Drawer>
      ) : null}
    </div>
  )
}
