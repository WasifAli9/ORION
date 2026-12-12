import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Activity,
  Bot,
  Clock3,
  Eye,
  Globe2,
  MessageSquare,
  Radio,
  ShieldAlert,
  Sparkles,
  Target,
} from 'lucide-react'
import { operatorSocketUrl, staffFetch } from '../api'
import { EmptyState, PageHeader, StatusPill, when } from '../ui'
import { fill, formatDuration, useAdminCopy } from '../portal'

function shortId(id) {
  return String(id || '').slice(0, 8)
}

function phaseTone(phase) {
  if (phase === 'operator') return 'info'
  if (phase === 'queued') return 'critical'
  return 'success'
}

function stateTone(state) {
  return state === 'processing' ? 'warning' : 'info'
}

function phaseLabel(t, phase) {
  return t[`sessionsPhase${phase[0].toUpperCase()}${phase.slice(1)}`] || phase
}

function MetaChip({ icon: Icon, label, value }) {
  return (
    <span className="sessions-meta-chip">
      <Icon size={13} strokeWidth={2} aria-hidden="true" />
      <span className="sessions-meta-label">{label}</span>
      <strong>{value}</strong>
    </span>
  )
}

export default function LiveSessions() {
  const t = useAdminCopy()
  const [params, setParams] = useSearchParams()
  const [sessions, setSessions] = useState([])
  const [active, setActive] = useState(params.get('id') || '')
  const [messages, setMessages] = useState([])
  const [notice, setNotice] = useState('')
  const [livePulse, setLivePulse] = useState(false)
  const threadRef = useRef(null)
  const activeRef = useRef(active)
  activeRef.current = active

  const selected = sessions.find((row) => row.id === active) || null

  async function loadList() {
    const body = await staffFetch('/api/sessions/active')
    const rows = body.items || []
    setSessions(rows)
    setActive((current) => {
      if (current && rows.some((row) => row.id === current)) return current
      const wanted = params.get('id')
      if (wanted && rows.some((row) => row.id === wanted)) return wanted
      return rows[0]?.id || ''
    })
  }

  async function loadThread(conversationId) {
    if (!conversationId) {
      setMessages([])
      return
    }
    const body = await staffFetch(`/api/conversations/${conversationId}`)
    setMessages(body.messages || [])
  }

  useEffect(() => {
    loadList().catch((error) => setNotice(error.message))
  }, [])

  useEffect(() => {
    if (!active) {
      setMessages([])
      return undefined
    }
    if (params.get('id') !== active) {
      setParams({ id: active }, { replace: true })
    }
    let stop = false
    loadThread(active).catch((error) => {
      if (!stop) setNotice(error.message)
    })
    return () => {
      stop = true
    }
  }, [active])

  useEffect(() => {
    const node = threadRef.current
    if (!node) return
    node.scrollTop = node.scrollHeight
  }, [messages, active])

  useEffect(() => {
    const socket = new WebSocket(operatorSocketUrl())
    let pulseTimer = 0
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data)
      if (message.type === 'session_message') {
        if (activeRef.current === message.conversation_id) {
          setMessages((rows) => [
            ...rows,
            {
              id: message.id || `live-${Date.now()}-${rows.length}`,
              role: message.role,
              text: message.text,
              outcome: message.outcome || null,
              created_at: new Date().toISOString(),
            },
          ])
        }
        setLivePulse(true)
        window.clearTimeout(pulseTimer)
        pulseTimer = window.setTimeout(() => setLivePulse(false), 900)
        return
      }
      if (message.type === 'session_upsert' || message.type === 'new_case' || message.type === 'case_update') {
        loadList().catch(() => {})
        if (activeRef.current && message.conversation_id === activeRef.current) {
          loadThread(activeRef.current).catch(() => {})
        }
        setLivePulse(true)
        window.clearTimeout(pulseTimer)
        pulseTimer = window.setTimeout(() => setLivePulse(false), 900)
        return
      }
      if (message.type === 'session_closed') {
        setSessions((rows) => rows.filter((row) => row.id !== message.conversation_id))
        if (activeRef.current === message.conversation_id) {
          setActive('')
          setMessages([])
        }
      }
    }
    const poll = window.setInterval(() => {
      loadList().catch(() => {})
    }, 5000)
    return () => {
      window.clearInterval(poll)
      window.clearTimeout(pulseTimer)
      socket.close()
    }
  }, [])

  const aiCount = sessions.filter((row) => row.phase === 'ai').length
  const queuedCount = sessions.filter((row) => row.phase === 'queued').length
  const operatorCount = sessions.filter((row) => row.phase === 'operator').length

  return (
    <div className={`live-page sessions-page${livePulse ? ' is-live' : ''}`}>
      <PageHeader title={t.sessionsTitle} body={t.sessionsBody}>
        {notice ? (
          <p className="esc-notice" role="status">
            {notice}
          </p>
        ) : null}
      </PageHeader>

      <div className="sessions-strip" aria-live="polite">
        <div className="sessions-chip">
          <Activity size={16} aria-hidden="true" />
          <span>{t.sessionsActive}</span>
          <strong>{sessions.length}</strong>
        </div>
        <div className="sessions-chip is-ai">
          <Bot size={16} aria-hidden="true" />
          <span>{t.sessionsPhaseAi}</span>
          <strong>{aiCount}</strong>
        </div>
        <div className="sessions-chip is-queued">
          <ShieldAlert size={16} aria-hidden="true" />
          <span>{t.sessionsPhaseQueued}</span>
          <strong>{queuedCount}</strong>
        </div>
        <div className="sessions-chip is-operator">
          <MessageSquare size={16} aria-hidden="true" />
          <span>{t.sessionsPhaseOperator}</span>
          <strong>{operatorCount}</strong>
        </div>
        <span className={`sessions-pulse${livePulse ? ' is-on' : ''}`}>
          <span className="sessions-pulse-dot" aria-hidden="true" />
          {t.sessionsLive}
        </span>
      </div>

      <div className="live-shell sessions-shell">
        <aside className="live-rail admin-card sessions-rail">
          <div className="live-rail-head">
            <div>
              <p className="ops-eyebrow">{t.sessionsList}</p>
              <h2 className="sessions-rail-title">{fill(t.sessionsOpenCount, { n: sessions.length })}</h2>
            </div>
          </div>

          {sessions.length === 0 ? (
            <EmptyState title={t.sessionsEmptyTitle} body={t.sessionsEmptyBody} />
          ) : (
            <ul className="live-queue sessions-queue">
              {sessions.map((row) => {
                const on = row.id === active
                const processing = row.agent_state === 'processing'
                return (
                  <li key={row.id}>
                    <button
                      type="button"
                      className={`live-queue-item sessions-queue-item${on ? ' is-on' : ''}${row.phase === 'queued' ? ' is-waiting' : ''}`}
                      onClick={() => setActive(row.id)}
                    >
                      <span className={`sessions-queue-mark${processing ? ' is-busy' : ''}`} aria-hidden="true">
                        {processing ? <Sparkles size={15} /> : <Radio size={15} />}
                      </span>
                      <span className="live-queue-copy">
                        <strong>S-{shortId(row.id)}</strong>
                        <span className="admin-muted">
                          {t[row.channel] || row.channel} · {formatDuration(row.duration_seconds)}
                          {row.intent ? ` · ${row.intent}` : ''}
                        </span>
                        {row.preview ? <span className="live-queue-summary">{row.preview}</span> : null}
                      </span>
                      <StatusPill tone={processing ? stateTone(row.agent_state) : phaseTone(row.phase)}>
                        {processing ? t.processing : phaseLabel(t, row.phase)}
                      </StatusPill>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </aside>

        {selected ? (
          <section className="live-panel admin-card sessions-panel">
            <header className="sessions-panel-head">
              <div className="sessions-panel-intro">
                <p className="ops-eyebrow">{t.sessionsWatching}</p>
                <h2 className="live-panel-title">S-{shortId(selected.id)}</h2>
                <div className="sessions-meta">
                  <MetaChip icon={Globe2} label={t.channel} value={t[selected.channel] || selected.channel} />
                  <MetaChip icon={Target} label={t.intent} value={selected.intent || t.none} />
                  <MetaChip icon={Clock3} label={t.duration} value={formatDuration(selected.duration_seconds)} />
                  <MetaChip icon={Activity} label={t.sessionsSentiment} value={t.sessionsSentimentNone} />
                </div>
              </div>
              <div className="live-panel-tools">
                <StatusPill tone={phaseTone(selected.phase)}>{phaseLabel(t, selected.phase)}</StatusPill>
                <StatusPill tone={stateTone(selected.agent_state)}>
                  {selected.agent_state === 'processing' ? t.processing : t.sessionsIdle}
                </StatusPill>
              </div>
            </header>

            {selected.phase !== 'ai' ? (
              <div className="live-banner sessions-banner">
                <p>{selected.phase === 'operator' ? t.sessionsEscalatedOwned : t.sessionsEscalatedQueued}</p>
                <div className="admin-row">
                  <Link className="admin-btn" to="/admin/live">
                    {t.openLive}
                  </Link>
                  <Link className="admin-btn is-ghost" to="/admin/escalations">
                    {t.openEscalations}
                  </Link>
                </div>
              </div>
            ) : null}

            <div className="sessions-thread-bar">
              <span>{fill(t.sessionsMessageCount, { n: messages.length })}</span>
              <span className={`sessions-stream-tag${livePulse ? ' is-on' : ''}`}>
                <span className="sessions-pulse-dot" aria-hidden="true" />
                {t.sessionsStreaming}
              </span>
            </div>

            <div ref={threadRef} className="live-thread sessions-thread" aria-live="polite">
              {messages.length === 0 ? (
                <div className="sessions-thread-empty">
                  <Radio size={28} strokeWidth={1.5} aria-hidden="true" />
                  <p className="admin-muted">{t.sessionsNoMessages}</p>
                </div>
              ) : (
                messages.map((message) => {
                  const role = message.role === 'agent' ? 'agent' : message.role
                  const label = t[role] || role
                  return (
                    <article key={message.id} className={`sessions-bubble is-${role}`}>
                      <span className="sessions-avatar" aria-hidden="true">
                        {role === 'agent' ? <Bot size={14} /> : role === 'operator' ? <MessageSquare size={14} /> : 'C'}
                      </span>
                      <div className="sessions-bubble-body">
                        <header>
                          <strong>{label}</strong>
                          {message.created_at ? <span>{when(message.created_at)}</span> : null}
                          {message.outcome ? <em>{t[message.outcome] || message.outcome}</em> : null}
                        </header>
                        <p>{message.text}</p>
                      </div>
                    </article>
                  )
                })
              )}
            </div>

            <footer className="sessions-foot">
              <span className="sessions-foot-note">
                <Eye size={15} aria-hidden="true" />
                {t.sessionsReadonly}
              </span>
            </footer>
          </section>
        ) : (
          <section className="live-panel admin-card live-panel-empty sessions-panel">
            <Radio size={32} strokeWidth={1.5} aria-hidden="true" />
            <EmptyState title={t.sessionsEmptyTitle} body={t.sessionsPickHint} />
          </section>
        )}
      </div>
    </div>
  )
}
