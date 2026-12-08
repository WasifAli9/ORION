import { useState } from 'react'
import { LIVE_CHATS, cloneSample } from '../sampleData'
import { Drawer, sampleLine } from '../ui'
import { localize, useAdminCopy, usePortal } from '../portal'

export default function OperatorChat() {
  const t = useAdminCopy()
  const { locale } = usePortal()
  const [chats, setChats] = useState(() => cloneSample(LIVE_CHATS))
  const [active, setActive] = useState(LIVE_CHATS[0].id)
  const [draft, setDraft] = useState('')
  const [note, setNote] = useState('')
  const [showNotes, setShowNotes] = useState(false)
  const chat = chats.find((item) => item.id === active) || chats[0]

  function update(id, recipe) {
    setChats((rows) => rows.map((row) => (row.id === id ? recipe(row) : row)))
  }

  function send(event) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || chat.status !== 'operator') return
    update(chat.id, (row) => ({
      ...row,
      messages: [...row.messages, { from: 'operator', text: { en: text, ur: text } }],
    }))
    setDraft('')
  }

  function addNote(event) {
    event.preventDefault()
    const text = note.trim()
    if (!text) return
    update(chat.id, (row) => ({ ...row, notes: [...row.notes, text] }))
    setNote('')
  }

  return (
    <div className="admin-split">
      <section className="admin-card">
        <h1>{t.liveTitle}</h1>
        <p className="admin-muted">{t.liveBody}</p>
        <ul className="admin-list">
          {chats.map((item) => (
            <li key={item.id}>
              <button type="button" className={`admin-list-btn ${item.id === chat.id ? 'is-on' : ''}`} onClick={() => setActive(item.id)}>
                <span>
                  <strong>{localize(item.customer, locale)}</strong>
                  <span className="admin-muted">{item.status === 'ai' ? t.agent : item.status === 'operator' ? t.operator : t.waiting}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="admin-card">
        <div className="admin-row">
          <h2 className="admin-card-title">{localize(chat.customer, locale)}</h2>
          <span className="sample-mark">{sampleLine(t, chat.messages.length)}</span>
        </div>
        <ul className="admin-thread">
          {chat.messages.map((message, index) => (
            <li key={`${message.from}-${index}`} className={`bubble-${message.from}`}>
              <strong>{t[message.from] || message.from}</strong>
              <p>{localize(message.text, locale)}</p>
            </li>
          ))}
        </ul>
        <div className="admin-row">
          <button
            type="button"
            className="admin-btn"
            disabled={chat.status === 'operator'}
            onClick={() =>
              update(chat.id, (row) => ({
                ...row,
                status: 'operator',
                messages: [...row.messages, { from: 'operator', text: { en: t.joined, ur: t.joined } }],
              }))
            }
          >
            {t.takeOver}
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            disabled={chat.status !== 'operator'}
            onClick={() =>
              update(chat.id, (row) => ({
                ...row,
                status: 'ai',
                messages: [...row.messages, { from: 'agent', text: { en: t.handed, ur: t.handed } }],
              }))
            }
          >
            {t.handBack}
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
            disabled={chat.status !== 'operator'}
          />
          <button type="submit" className="admin-btn" disabled={chat.status !== 'operator' || !draft.trim()}>
            {t.send}
          </button>
        </form>
      </section>
      {showNotes ? (
        <Drawer title={t.note} closeLabel={t.close} onClose={() => setShowNotes(false)}>
          <p className="admin-muted">{t.notePlaceholder}</p>
          <ul className="admin-list">
            {chat.notes.length === 0 ? <li>{t.none}</li> : chat.notes.map((item) => <li key={item}>{item}</li>)}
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
