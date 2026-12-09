import { useEffect, useRef, useState } from 'react'
import { operatorSocketUrl, staffFetch } from '../api'
import { readSession } from '../session'
import { Drawer, EmptyState } from '../ui'
import { useAdminCopy } from '../portal'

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
  const chat = chats.find((item) => item.id === active) || null
  activeRef.current = chat

  async function load() {
    const body = await staffFetch('/api/escalations')
    const rows = (body.items || []).filter((item) => {
      const open = ['pending', 'accepted', 'in_progress', 'callback_scheduled'].includes(item.status)
      if (!open) return false
      return !item.owner_email || (item.owner_email === session.email && item.phase === 'operator')
    })
    setChats(rows)
    setActive((current) => current || rows[0]?.id || null)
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
      if (message.type === 'ok' || message.type === 'new_case' || message.type === 'case_update') load().catch(() => {})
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

  return (
    <div className="admin-split">
      <section className="admin-card">
        <h1>{t.liveTitle}</h1>
        <p className="admin-muted">{t.liveBody}</p>
        {notice ? <p role="status">{notice}</p> : null}
        {chats.length === 0 ? (
          <EmptyState title={t.liveEmptyTitle} body={t.liveEmptyBody} />
        ) : (
          <ul className="admin-list">
            {chats.map((item) => (
              <li key={item.id}>
                <button type="button" className={`admin-list-btn ${item.id === chat?.id ? 'is-on' : ''}`} onClick={() => setActive(item.id)}>
                  <span>
                    <strong>C-{item.id}</strong>
                    <span className="admin-muted">{item.phase === 'operator' ? t.operator : t.waiting}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {chat ? (
        <section className="admin-card">
          <div className="admin-row">
            <h2 className="admin-card-title">C-{chat.id}</h2>
          </div>
          <ul className="admin-thread">
            {messages.map((message) => (
              <li key={message.id} className={`bubble-${message.role === 'agent' ? 'agent' : message.role}`}>
                <strong>{t[message.role] || message.role}</strong>
                <p>{message.text}</p>
              </li>
            ))}
          </ul>
          <div className="admin-row">
            <button type="button" className="admin-btn" disabled={chat.phase === 'operator'} onClick={takeOver}>
              {t.takeOver}
            </button>
            <button type="button" className="admin-btn admin-btn-ghost" disabled={chat.phase !== 'operator'} onClick={() => command('return_to_ai')}>
              {t.handBack}
            </button>
            <button type="button" className="admin-btn admin-btn-ghost" disabled={chat.phase !== 'operator'} onClick={() => command('end')}>
              {t.endCase}
            </button>
            <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setShowNotes(true)}>
              {t.note}
            </button>
          </div>
          <form className="admin-compose" onSubmit={send}>
            <label className="sr-only" htmlFor="operator-draft">
              {t.composer}
            </label>
            <textarea
              id="operator-draft"
              className="admin-input"
              rows="3"
              placeholder={t.composer}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={chat.phase !== 'operator'}
            />
            <button type="submit" className="admin-btn" disabled={chat.phase !== 'operator' || !draft.trim()}>
              {t.send}
            </button>
          </form>
        </section>
      ) : null}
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
