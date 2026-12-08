import { useMemo, useState } from 'react'
import { CONVERSATIONS, maskEmail, maskPhone } from '../sampleData'
import { readSession } from '../session'
import { Drawer, EmptyState, StatusPill, sampleLine } from '../ui'
import { fill, localize, useAdminCopy, usePortal } from '../portal'

const PAGE_SIZE = 25

function download(filename, text) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export default function ConversationLog() {
  const t = useAdminCopy()
  const { locale } = usePortal()
  const session = readSession()
  const operator = session?.role === 'operator'
  const admin = session?.role === 'administrator'
  const [channel, setChannel] = useState('all')
  const [outcome, setOutcome] = useState('all')
  const [sentiment, setSentiment] = useState('all')
  const [intent, setIntent] = useState('all')
  const [keyword, setKeyword] = useState('')
  const [from, setFrom] = useState('2026-11-01')
  const [to, setTo] = useState('2026-12-08')
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState('')
  const [playing, setPlaying] = useState(false)

  const filtered = useMemo(() => {
    const needle = keyword.trim().toLowerCase()
    return CONVERSATIONS.filter((row) => {
      if (channel !== 'all' && row.channel !== channel) return false
      if (outcome !== 'all' && row.outcome !== outcome) return false
      if (sentiment !== 'all' && row.sentiment !== sentiment) return false
      if (intent !== 'all' && row.intent !== intent) return false
      if (row.start < from || row.start > to) return false
      if (!needle) return true
      const blob = row.turns.map((turn) => `${localize(turn.text, 'en')} ${localize(turn.text, 'ur')}`).join(' ').toLowerCase()
      return row.id.toLowerCase().includes(needle) || blob.includes(needle) || t[row.intent].toLowerCase().includes(needle)
    })
  }, [channel, outcome, sentiment, intent, keyword, from, to, t])

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pages)
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  const selected = CONVERSATIONS.find((row) => row.id === openId)
  const reveal = selected && (!operator || selected.assigned === session.email)

  function exportRows() {
    const header = ['id', 'channel', 'intent', 'outcome', 'sentiment', 'start', 'duration']
    const lines = filtered.map((row) =>
      [row.id, row.channel, row.intent, row.outcome, row.sentiment, row.start, row.duration].join(','),
    )
    download('orion-sample-conversations.csv', [header.join(','), ...lines].join('\n'))
  }

  return (
    <div className="admin-stack">
      <header className="admin-card">
        <h1>{t.logsTitle}</h1>
        <p className="admin-muted">{t.logsBody}</p>
        <p className="admin-muted">{fill(t.rows, { n: filtered.length })}</p>
        <div className="admin-filters">
          <label>
            {t.dateFrom}
            <input className="admin-input" type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1) }} />
          </label>
          <label>
            {t.dateTo}
            <input className="admin-input" type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1) }} />
          </label>
          <label>
            {t.channel}
            <select className="admin-input" value={channel} onChange={(event) => { setChannel(event.target.value); setPage(1) }}>
              <option value="all">{t.all}</option>
              <option value="web">{t.web}</option>
              <option value="phone">{t.phone}</option>
            </select>
          </label>
          <label>
            {t.intent}
            <select className="admin-input" value={intent} onChange={(event) => { setIntent(event.target.value); setPage(1) }}>
              <option value="all">{t.all}</option>
              {['billing', 'packages', 'outage', 'human'].map((key) => (
                <option key={key} value={key}>{t[key]}</option>
              ))}
            </select>
          </label>
          <label>
            {t.outcome}
            <select className="admin-input" value={outcome} onChange={(event) => { setOutcome(event.target.value); setPage(1) }}>
              <option value="all">{t.all}</option>
              {['answered', 'abstained', 'escalated', 'callback'].map((key) => (
                <option key={key} value={key}>{t[key]}</option>
              ))}
            </select>
          </label>
          <label>
            {t.sentiment}
            <select className="admin-input" value={sentiment} onChange={(event) => { setSentiment(event.target.value); setPage(1) }}>
              <option value="all">{t.all}</option>
              {['positive', 'neutral', 'negative'].map((key) => (
                <option key={key} value={key}>{t[key]}</option>
              ))}
            </select>
          </label>
          <label>
            {t.search}
            <input className="admin-input" value={keyword} onChange={(event) => { setKeyword(event.target.value); setPage(1) }} />
          </label>
        </div>
        {admin ? (
          <div className="admin-row">
            <button type="button" className="admin-btn" onClick={exportRows} disabled={!filtered.length}>
              {t.exportCsv}
            </button>
            <p className="admin-muted">{t.exportNote}</p>
          </div>
        ) : null}
      </header>
      <section className="admin-card">
        {rows.length === 0 ? (
          <EmptyState title={t.emptyTitle} body={t.emptyBody} />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>{t.channel}</th>
                  <th>{t.intent}</th>
                  <th>{t.outcome}</th>
                  <th>{t.sentiment}</th>
                  <th>{t.time}</th>
                  <th>{t.duration}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <button type="button" className="admin-text-btn" onClick={() => { setOpenId(row.id); setPlaying(false) }}>
                        {row.id}
                      </button>
                    </td>
                    <td>{t[row.channel]}</td>
                    <td>{t[row.intent]}</td>
                    <td>{t[row.outcome]}</td>
                    <td>{t[row.sentiment]}</td>
                    <td>
                      {row.start} {row.clock}
                    </td>
                    <td>{row.duration}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="admin-row">
          <button type="button" className="admin-btn admin-btn-ghost" disabled={safePage === 1} onClick={() => setPage(safePage - 1)}>
            {t.previous}
          </button>
          <span>{fill(t.pageOf, { page: safePage, pages })}</span>
          <button type="button" className="admin-btn admin-btn-ghost" disabled={safePage === pages} onClick={() => setPage(safePage + 1)}>
            {t.next}
          </button>
        </div>
      </section>
      {selected ? (
        <Drawer title={selected.id} closeLabel={t.close} onClose={() => setOpenId('')}>
          <p className="admin-muted">{sampleLine(t, selected.turns.length)}</p>
          <p>
            {t.contact}:{' '}
            {reveal
              ? selected.email || selected.phone || '—'
              : maskEmail(selected.email) || maskPhone(selected.phone) || '—'}{' '}
            <StatusPill tone={reveal ? 'info' : 'warning'}>{reveal ? t.visible : t.masked}</StatusPill>
          </p>
          <ul className="admin-thread">
            {selected.turns.map((turn, index) => (
              <li key={`${turn.at}-${index}`}>
                <strong>
                  {turn.speaker === 'customer' ? t.customer : t.agent} · {turn.at}
                </strong>
                <p>{localize(turn.text, locale)}</p>
                {turn.evidence ? (
                  <div className="admin-evidence">
                    <h3>{t.evidence}</h3>
                    <p>{t.sources}</p>
                    <ul>
                      {turn.evidence.sources.length === 0 ? <li>{t.none}</li> : turn.evidence.sources.map((source) => (
                        <li key={source.title}>
                          {source.title} · {source.section} · {source.score}
                        </li>
                      ))}
                    </ul>
                    <p>{t.claims}</p>
                    <ul>
                      {turn.evidence.claims.length === 0 ? <li>{t.none}</li> : turn.evidence.claims.map((claim) => (
                        <li key={claim.text}>
                          {claim.text} · {t[claim.outcome]}
                        </li>
                      ))}
                    </ul>
                    <p>
                      {t.recovery}: {t[turn.evidence.recovery] || turn.evidence.recovery}
                    </p>
                    <p>
                      {t.confidence}: {turn.evidence.confidence}
                    </p>
                    <p>
                      {t.timings}: {turn.evidence.timings}
                    </p>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
          {selected.channel === 'phone' ? (
            selected.consented && selected.retained ? (
              <div>
                <button type="button" className="admin-btn" onClick={() => setPlaying((value) => !value)}>
                  {t.play}
                </button>
                {playing ? <p className="admin-muted">{t.playSample}</p> : null}
              </div>
            ) : (
              <p className="admin-muted">{t.playBlocked}</p>
            )
          ) : null}
        </Drawer>
      ) : null}
    </div>
  )
}
