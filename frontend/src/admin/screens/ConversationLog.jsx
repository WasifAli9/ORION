import { useEffect, useMemo, useState } from 'react'
import { staffFetch } from '../api'
import { readSession } from '../session'
import { Drawer, EmptyState, PageHeader, when } from '../ui'
import { fill, useAdminCopy } from '../portal'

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

function dayOf(value) {
  return (value || '').slice(0, 10)
}

export default function ConversationLog() {
  const t = useAdminCopy()
  const session = readSession()
  const admin = session?.role === 'administrator'
  const [rows, setRows] = useState([])
  const [detail, setDetail] = useState(null)
  const [channel, setChannel] = useState('all')
  const [outcome, setOutcome] = useState('all')
  const [keyword, setKeyword] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const params = new URLSearchParams()
    if (from) params.set('from', from)
    if (to) params.set('to', to)
    const query = params.toString()
    staffFetch(`/api/conversations${query ? `?${query}` : ''}`)
      .then((body) => setRows(body.items || []))
      .catch((error) => setNotice(error.message))
  }, [from, to])

  useEffect(() => {
    if (!openId) {
      setDetail(null)
      return undefined
    }
    let stop = false
    staffFetch(`/api/conversations/${openId}`)
      .then((body) => {
        if (!stop) setDetail(body)
      })
      .catch((error) => setNotice(error.message))
    return () => {
      stop = true
    }
  }, [openId])

  const filtered = useMemo(() => {
    const needle = keyword.trim().toLowerCase()
    return rows.filter((row) => {
      if (channel !== 'all' && row.channel !== channel) return false
      if (outcome !== 'all' && row.outcome !== outcome) return false
      if (!needle) return true
      return row.id.toLowerCase().includes(needle) || (row.summary || '').toLowerCase().includes(needle)
    })
  }, [rows, channel, outcome, keyword])

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pages)
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  function exportRows() {
    const header = ['id', 'channel', 'outcome', 'status', 'started_at']
    const lines = filtered.map((row) => [row.id, row.channel, row.outcome || '', row.status, row.started_at].join(','))
    download('orion-conversations.csv', [header.join(','), ...lines].join('\n'))
  }

  return (
    <div className="admin-stack">
      <PageHeader title={t.logsTitle} body={t.logsBody}>
        <p className="admin-muted">{fill(t.liveRows, { n: filtered.length })}</p>
        {notice ? <p role="status">{notice}</p> : null}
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
            {t.outcome}
            <select className="admin-input" value={outcome} onChange={(event) => { setOutcome(event.target.value); setPage(1) }}>
              <option value="all">{t.all}</option>
              <option value="customer_ended">{t.customer_ended}</option>
              <option value="operator_ended">{t.operator_ended}</option>
              <option value="inactive">{t.inactive}</option>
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
      </PageHeader>
      <section className="admin-card">
        {visible.length === 0 ? (
          <EmptyState title={t.liveEmptyTitle} body={t.liveEmptyBody} />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>{t.channel}</th>
                  <th>{t.outcome}</th>
                  <th>{t.status}</th>
                  <th>{t.time}</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <button type="button" className="admin-text-btn" onClick={() => setOpenId(row.id)}>
                        {row.id.slice(0, 8)}
                      </button>
                    </td>
                    <td>{t[row.channel] || row.channel}</td>
                    <td>{row.outcome ? t[row.outcome] || row.outcome : t.open}</td>
                    <td>{t[row.status] || row.status}</td>
                    <td>{dayOf(row.started_at)}</td>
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
      {openId && detail ? (
        <Drawer title={detail.conversation.id.slice(0, 8)} closeLabel={t.close} onClose={() => setOpenId('')}>
          <p>{detail.conversation.summary || t.none}</p>
          <ul className="admin-thread">
            {detail.messages.map((turn) => (
              <li key={turn.id}>
                <strong>
                  {t[turn.role] || turn.role} · {when(turn.created_at)}
                </strong>
                <p>{turn.text}</p>
                {turn.role === 'agent' && turn.sources?.length ? (
                  <div className="admin-evidence">
                    <h3>{t.evidence}</h3>
                    <ul>
                      {turn.sources.map((source) => (
                        <li key={`${source.title}-${source.section || source.heading || ''}`}>
                          {source.title} · {source.section || source.heading || ''}
                        </li>
                      ))}
                    </ul>
                    <p>
                      {t.outcome}: {turn.outcome || t.none}
                    </p>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </Drawer>
      ) : null}
    </div>
  )
}
