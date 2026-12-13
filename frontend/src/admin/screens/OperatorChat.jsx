import { useEffect, useRef, useState } from 'react'
import { Bot, Hand, MessageSquare, NotebookPen, PhoneOff, Send, ShieldAlert } from 'lucide-react'
import { operatorSocketUrl, staffFetch } from '../api'
import { inLiveQueue, needsAccept } from '../escalationState'
import { readSession } from '../session'
import { Drawer, EmptyState, IconButton, PageHeader, StatusPill, when } from '../ui'
import { fill, useAdminCopy } from '../portal'

export default function OperatorChat() {
  const t = useAdminCopy()
  const session = readSession()
  const [chats, setChats] = useState([])
  const [active, setActive] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [note, setNote] = useState('')
  const [notes, setNotes] = useState({})
  const [showNotes, setShowNotes] = useState(false)
  const [notice, setNotice] = useState('')
  const socketRef = useRef(null)
  const activeRef = useRef(null)
  const threadRef = useRef(null)
  const chat = chats.find((item) => item.id === active) || null
  activeRef.current = chat
  const live = chat?.phase === 'operator'

  async function load() {
    const body = await staffFetch('/api/escalations')
    const rows = (body.items || []).filter((item) => inLiveQueue(item, session.email))
    setChats(rows)
    setActive((current) => {
      if (current && rows.some((row) => row.id === current)) return current
      return rows[0]?.id || null
    })
  }

  useEffect(() => {
    load().catch((error) => setNotice(error.message))
  }, [])

  useEffect(() => {
    if (!chat) {
      setMessages([])
      return undefined
    }
    let stop = false
    staffFetch(`/api/conversations/${chat.conversation_id}`)
      .then((body) => {
        if (!stop) setMessages(body.messages || [])
      })
      .catch((error) => setNotice(error.message))
    return () => {
      stop = true
    }
  }, [chat?.conversation_id])

  useEffect(() => {
    const node = threadRef.current
    if (!node) return
    node.scrollTop = node.scrollHeight
  }, [messages, chat?.id])

  function dropByConversation(conversationId) {
    if (!conversationId) return
    setChats((rows) => rows.filter((row) => row.conversation_id !== conversationId))
    if (activeRef.current?.conversation_id === conversationId) {
      setActive(null)
      setMessages([])
    }
  }

  function applyCase(caseRow) {
    if (!caseRow) return
    if (!inLiveQueue(caseRow, session.email)) {
      setChats((rows) => rows.filter((row) => row.id !== caseRow.id))
      setActive((current) => {
        if (current === caseRow.id) {
          setMessages([])
          return null
        }
        return current
      })
      return
    }
    setChats((rows) => {
      const index = rows.findIndex((row) => row.id === caseRow.id)
      if (index < 0) return [...rows, caseRow]
      return rows.map((row, i) => (i === index ? { ...row, ...caseRow } : row))
    })
  }

  useEffect(() => {
    const socket = new WebSocket(operatorSocketUrl())
    socketRef.current = socket
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data)
      if (message.type === 'customer_message') {
        if (activeRef.current?.conversation_id === message.conversation_id) {
          setMessages((rows) => [...rows, { id: `live-${Date.now()}`, role: 'customer', text: message.text }])
        }
        return
      }
      if (message.type === 'ok' && message.action === 'reply') {
        setMessages((rows) => [...rows, { id: `op-${Date.now()}`, role: 'operator', text: message.text }])
        load().catch(() => {})
        return
      }
      if (message.type === 'ok' && (message.action === 'end' || message.action === 'return_to_ai')) {
        if (activeRef.current) {
          dropByConversation(activeRef.current.conversation_id)
        }
        load().catch(() => {})
        return
      }
      if (message.type === 'session_closed') {
        dropByConversation(message.conversation_id)
        load().catch(() => {})
        return
      }
      if (message.type === 'case_update') {
        applyCase(message.case)
        load().catch(() => {})
        return
      }
      if (message.type === 'ok' || message.type === 'new_case') {
        load().catch(() => {})
      }
      if (message.type === 'error') setNotice(message.message)
    }
    return () => socket.close()
  }, [])

  function send(event) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || !chat || chat.phase !== 'operator' || socketRef.current?.readyState !== WebSocket.OPEN) return
    socketRef.current.send(JSON.stringify({ type: 'reply', case_id: chat.id, text }))
    setDraft('')
  }

  async function takeOver() {
    if (!chat) return
    try {
      await staffFetch(`/api/escalations/${chat.id}/accept`, { method: 'POST' })
      setNotice(t.youOwn)
      await load()
    } catch (error) {
      setNotice(error.message)
    }
  }

  function command(type) {
    if (!chat || socketRef.current?.readyState !== WebSocket.OPEN) return
    socketRef.current.send(JSON.stringify({ type, case_id: chat.id }))
  }

  function addNote(event) {
    event.preventDefault()
    const text = note.trim()
    if (!text || !chat) return
    setNotes((current) => ({ ...current, [chat.id]: [...(current[chat.id] || []), text] }))
    setNote('')
  }

  const chatNotes = chat ? notes[chat.id] || [] : []
  const waitingCount = chats.filter(needsAccept).length

  return (
    <div className="live-page">
      <PageHeader title={t.liveTitle} body={t.liveBody}>
        {notice ? (
          <p className="esc-notice" role="status">
            {notice}
          </p>
        ) : null}
      </PageHeader>

      <div className="live-shell">
        <aside className="live-rail admin-card">
          <div className="live-rail-head">
            <h2 className="admin-card-title">{t.liveQueue}</h2>
            <span className="live-rail-count">
              {waitingCount > 0 ? fill(t.liveWaitingCount, { n: waitingCount }) : fill(t.liveOpenCount, { n: chats.length })}
            </span>
          </div>

          {chats.length === 0 ? (
            <EmptyState title={t.liveEmptyTitle} body={t.liveEmptyBody} />
          ) : (
            <ul className="live-queue">
              {chats.map((item) => {
                const waiting = needsAccept(item)
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`live-queue-item${item.id === chat?.id ? ' is-on' : ''}${waiting ? ' is-waiting' : ''}`}
                      onClick={() => setActive(item.id)}
                    >
                      <span className="live-queue-mark" aria-hidden="true">
                        <ShieldAlert size={16} />
                      </span>
                      <span className="live-queue-copy">
                        <strong>C-{item.id}</strong>
                        <span className="admin-muted">
                          {when(item.created_at)} · {t[item.trigger] || item.trigger}
                        </span>
                        {item.summary ? <span className="live-queue-summary">{item.summary}</span> : null}
                      </span>
                      <StatusPill tone={waiting ? 'critical' : 'info'}>{waiting ? t.waiting : t.operator}</StatusPill>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </aside>

        {chat ? (
          <section className="live-panel admin-card">
            <header className="live-panel-head">
              <div>
                <p className="ops-eyebrow">{live ? t.liveActive : t.needs_accept}</p>
                <h2 className="live-panel-title">C-{chat.id}</h2>
                <p className="admin-muted">
                  {t[chat.channel] || chat.channel} · {t[chat.trigger] || chat.trigger}
                  {chat.summary ? ` · ${chat.summary}` : ''}
                </p>
              </div>
              <div className="live-panel-tools">
                <StatusPill tone={live ? 'info' : 'critical'}>{live ? t.operator : t.waiting}</StatusPill>
                <IconButton icon={Hand} label={t.takeOver} tone="primary" disabled={live} onClick={takeOver} />
                <IconButton icon={Bot} label={t.handBack} disabled={!live} onClick={() => command('return_to_ai')} />
                <IconButton icon={PhoneOff} label={t.endCase} tone="danger" disabled={!live} onClick={() => command('end')} />
                <IconButton icon={NotebookPen} label={t.note} onClick={() => setShowNotes(true)} />
              </div>
            </header>

            {!live ? (
              <div className="live-banner">
                <p>{t.liveAcceptHint}</p>
                <button type="button" className="admin-btn" onClick={takeOver}>
                  <Hand size={15} strokeWidth={1.85} aria-hidden="true" />
                  {t.takeOver}
                </button>
              </div>
            ) : null}

            <div ref={threadRef} className="live-thread" aria-live="polite">
              {messages.length === 0 ? (
                <p className="admin-muted live-thread-empty">{t.liveNoMessages}</p>
              ) : (
                messages.map((message) => {
                  const role = message.role === 'agent' ? 'agent' : message.role
                  return (
                    <article key={message.id} className={`live-bubble is-${role}`}>
                      <header>
                        <strong>{t[role] || role}</strong>
                      </header>
                      <p>{message.text}</p>
                    </article>
                  )
                })
              )}
            </div>

            <form className="live-compose" onSubmit={send}>
              <label className="sr-only" htmlFor="operator-draft">
                {t.composer}
              </label>
              <textarea
                id="operator-draft"
                className="admin-input live-compose-input"
                rows="3"
                placeholder={live ? t.composer : t.liveAcceptHint}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                disabled={!live}
              />
              <IconButton type="submit" icon={Send} label={t.send} tone="primary" disabled={!live || !draft.trim()} />
            </form>
          </section>
        ) : (
          <section className="live-panel admin-card live-panel-empty">
            <MessageSquare size={28} strokeWidth={1.6} aria-hidden="true" />
            <EmptyState title={t.liveEmptyTitle} body={t.livePickHint} />
          </section>
        )}
      </div>

      {showNotes && chat ? (
        <Drawer title={t.note} closeLabel={t.close} onClose={() => setShowNotes(false)}>
          <p className="admin-muted">{t.notePlaceholder}</p>
          <ul className="admin-list">
            {chatNotes.length === 0 ? <li>{t.none}</li> : chatNotes.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <form onSubmit={addNote}>
            <label>
              {t.note}
              <textarea className="admin-input" rows="3" value={note} onChange={(event) => setNote(event.target.value)} />
            </label>
            <button type="submit" className="admin-btn">
              {t.addNote}
            </button>
          </form>
        </Drawer>
      ) : null}
    </div>
  )
}
