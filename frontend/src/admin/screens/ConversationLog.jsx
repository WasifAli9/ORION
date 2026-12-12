import { useEffect, useMemo, useState } from 'react'
import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Download,
  MessageSquare,
  MessagesSquare,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react'
import { staffFetch } from '../api'
import FilterBar from '../FilterBar'
import { readSession } from '../session'
import { Drawer, EmptyState, IconButton, StatusPill, when } from '../ui'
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

function shortId(id) {
  return (id || '').slice(0, 8)
}

function outcomeTone(value) {
  if (!value) return 'info'
  if (value === 'customer_ended' || value === 'operator_ended') return 'success'
  if (value === 'inactive') return 'warning'
  return 'info'
}

function statusTone(value) {
  if (value === 'open' || value === 'active') return 'info'
  if (value === 'closed') return 'success'
  return 'warning'
}

export default function ConversationLog() {
  const t = useAdminCopy()
  const session = readSession()
  const admin = session?.role === 'administrator'
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [channel, setChannel] = useState('all')
  const [outcome, setOutcome] = useState('all')
  const [keyword, setKeyword] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [sortBy, setSortBy] = useState('started_at')
  const [sortDir, setSortDir] = useState('desc')
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const params = new URLSearchParams()
    if (from) params.set('from', from)
    if (to) params.set('to', to)
    const query = params.toString()
    setLoading(true)
    staffFetch(`/api/conversations${query ? `?${query}` : ''}`)
      .then((body) => {
        setRows(body.items || [])
        setNotice('')
      })
      .catch((error) => setNotice(error.message))
      .finally(() => setLoading(false))
  }, [from, to])

  useEffect(() => {
    if (!openId) {
      setDetail(null)
      setDetailLoading(false)
      return undefined
    }
    let stop = false
    setDetailLoading(true)
    staffFetch(`/api/conversations/${openId}`)
      .then((body) => {
        if (!stop) setDetail(body)
      })
      .catch((error) => {
        if (!stop) setNotice(error.message)
      })
      .finally(() => {
        if (!stop) setDetailLoading(false)
      })
    return () => {
      stop = true
    }
  }, [openId])

  const filtered = useMemo(() => {
    const needle = keyword.trim().toLowerCase()
    const next = rows.filter((row) => {
      if (channel !== 'all' && row.channel !== channel) return false
      if (outcome !== 'all' && row.outcome !== outcome) return false
      if (!needle) return true
      return row.id.toLowerCase().includes(needle) || (row.summary || '').toLowerCase().includes(needle)
    })
    const factor = sortDir === 'asc' ? 1 : -1
    return [...next].sort((a, b) => {
      const left = String(a[sortBy] || '')
      const right = String(b[sortBy] || '')
      return left.localeCompare(right) * factor
    })
  }, [rows, channel, outcome, keyword, sortBy, sortDir])

  const stats = useMemo(() => {
    let web = 0
    let phone = 0
    let open = 0
    for (const row of filtered) {
      if (row.channel === 'web') web += 1
      if (row.channel === 'phone') phone += 1
      if (row.status === 'open' || row.status === 'active' || !row.outcome) open += 1
    }
    return { total: filtered.length, web, phone, open }
  }, [filtered])

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pages)
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  const openConversation = detail?.conversation

  function exportRows() {
    const header = ['id', 'channel', 'outcome', 'status', 'started_at']
    const lines = filtered.map((row) => [row.id, row.channel, row.outcome || '', row.status, row.started_at].join(','))
    download('orion-conversations.csv', [header.join(','), ...lines].join('\n'))
  }

  function clearFilters() {
    setChannel('all')
    setOutcome('all')
    setKeyword('')
    setFrom('')
    setTo('')
    setSortBy('started_at')
    setSortDir('desc')
    setPage(1)
  }

  return (
    <div className="conv-page">
      <header className="admin-card conv-head">
        <div>
          <p className="conv-eyebrow">{t.logsEyebrow}</p>
          <h1>{t.logsTitle}</h1>
          <p className="admin-muted">{t.logsBody}</p>
        </div>
        <span className="conv-badge">{t.logsBadge}</span>
      </header>

      {notice ? (
        <div className="conv-alert" role="status">
          <p>{notice}</p>
        </div>
      ) : null}

      <section className="conv-kpis" aria-label={t.logsOverview}>
        <article className="conv-kpi conv-kpi-total">
          <span className="conv-kpi-icon" aria-hidden="true">
            <MessageSquare size={18} />
          </span>
          <div>
            <p className="conv-kpi-label">{t.logsMatching}</p>
            <p className="conv-kpi-value">{loading ? '—' : stats.total}</p>
            <p className="conv-kpi-detail">{fill(t.liveRows, { n: stats.total })}</p>
          </div>
        </article>
        <article className="conv-kpi">
          <span className="conv-kpi-icon" aria-hidden="true">
            <MessagesSquare size={18} strokeWidth={1.85} />
          </span>
          <div>
            <p className="conv-kpi-label">{t.web}</p>
            <p className="conv-kpi-value">{loading ? '—' : stats.web}</p>
            <p className="conv-kpi-detail">{t.logsWebDetail}</p>
          </div>
        </article>
        <article className="conv-kpi">
          <span className="conv-kpi-icon" aria-hidden="true">
            <PhoneCall size={18} strokeWidth={1.85} />
          </span>
          <div>
            <p className="conv-kpi-label">{t.phone}</p>
            <p className="conv-kpi-value">{loading ? '—' : stats.phone}</p>
            <p className="conv-kpi-detail">{t.logsPhoneDetail}</p>
          </div>
        </article>
        <article className="conv-kpi">
          <span className="conv-kpi-icon" aria-hidden="true">
            <ShieldCheck size={18} />
          </span>
          <div>
            <p className="conv-kpi-label">{t.logsOpen}</p>
            <p className="conv-kpi-value">{loading ? '—' : stats.open}</p>
            <p className="conv-kpi-detail">{t.logsOpenDetail}</p>
          </div>
        </article>
      </section>

      <section className="admin-card conv-filters" aria-label={t.logsFiltersTitle}>
        <FilterBar
          search={{
            value: keyword,
            onChange: (value) => {
              setKeyword(value)
              setPage(1)
            },
          }}
          searchPlaceholder={t.logsSearchHint}
          fields={[
            {
              key: 'from',
              label: t.dateFrom,
              type: 'date',
              value: from,
              onChange: (value) => {
                setFrom(value)
                setPage(1)
              },
            },
            {
              key: 'to',
              label: t.dateTo,
              type: 'date',
              value: to,
              onChange: (value) => {
                setTo(value)
                setPage(1)
              },
            },
            {
              key: 'channel',
              label: t.channel,
              type: 'select',
              value: channel,
              onChange: (value) => {
                setChannel(value)
                setPage(1)
              },
              options: [
                { value: 'all', label: t.all },
                { value: 'web', label: t.web },
                { value: 'phone', label: t.phone },
              ],
            },
            {
              key: 'outcome',
              label: t.outcome,
              type: 'select',
              value: outcome,
              onChange: (value) => {
                setOutcome(value)
                setPage(1)
              },
              options: [
                { value: 'all', label: t.all },
                { value: 'customer_ended', label: t.customer_ended },
                { value: 'operator_ended', label: t.operator_ended },
                { value: 'inactive', label: t.inactive },
              ],
            },
          ]}
          sort={{
            value: sortBy,
            onChange: setSortBy,
            direction: sortDir,
            onDirection: setSortDir,
            options: [
              { value: 'started_at', label: t.dateFrom },
              { value: 'channel', label: t.channel },
              { value: 'outcome', label: t.outcome },
              { value: 'status', label: t.status },
            ],
          }}
          onClear={clearFilters}
          actions={
            admin ? (
              <IconButton icon={Download} label={t.exportCsv} tone="primary" onClick={exportRows} disabled={!filtered.length} />
            ) : null
          }
        />
      </section>

      <section className="admin-card conv-list" aria-labelledby="conv-list-title">
        <div className="conv-section-head conv-list-head">
          <div>
            <h2 id="conv-list-title" className="admin-card-title">
              {t.logsListTitle}
            </h2>
            <p className="admin-muted">{t.logsListBody}</p>
          </div>
          <span className="conv-live-count">
            <CalendarRange size={14} aria-hidden="true" />
            {fill(t.pageOf, { page: safePage, pages })}
          </span>
        </div>

        {loading ? (
          <p className="admin-muted">{t.logsLoading}</p>
        ) : visible.length === 0 ? (
          <EmptyState title={t.liveEmptyTitle} body={t.liveEmptyBody} />
        ) : (
          <ul className="conv-card-list">
            {visible.map((row) => {
              const ChannelIcon = row.channel === 'phone' ? PhoneCall : MessagesSquare
              const openChat = row.status === 'open' || row.status === 'active'
              return (
                <li key={row.id}>
                  <button type="button" className={`conv-card${openChat ? ' is-open' : ''}`} onClick={() => setOpenId(row.id)}>
                    <span className={`conv-card-mark is-${row.channel}${openChat ? ' is-live' : ''}`} aria-hidden="true">
                      <ChannelIcon size={18} strokeWidth={1.85} />
                    </span>
                    <div className="conv-card-copy">
                      <div className="conv-card-top">
                        <strong>
                          <span className="conv-id">{shortId(row.id)}</span>
                          <span className="admin-muted"> · {t[row.channel] || row.channel}</span>
                        </strong>
                        <div className="conv-card-pills">
                          <StatusPill tone={statusTone(row.status)}>{t[row.status] || row.status}</StatusPill>
                          <StatusPill tone={outcomeTone(row.outcome)}>
                            {row.outcome ? t[row.outcome] || row.outcome : t.open}
                          </StatusPill>
                        </div>
                      </div>
                      <p className="conv-card-summary">{row.summary?.trim() ? row.summary : t.logsNoSummary}</p>
                      <div className="conv-card-meta">
                        <span>
                          {t.time}: {dayOf(row.started_at) || when(row.started_at) || t.none}
                        </span>
                        <span className="conv-open-hint">{t.logsOpenChat}</span>
                      </div>
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        <div className="conv-pager">
          <IconButton
            icon={ChevronLeft}
            label={t.previous}
            disabled={safePage === 1 || loading}
            onClick={() => setPage(safePage - 1)}
          />
          <span>{fill(t.pageOf, { page: safePage, pages })}</span>
          <IconButton
            icon={ChevronRight}
            label={t.next}
            disabled={safePage === pages || loading}
            onClick={() => setPage(safePage + 1)}
          />
        </div>
      </section>

      {openId ? (
        <Drawer title={shortId(openId)} closeLabel={t.close} onClose={() => setOpenId('')}>
          {detailLoading || !detail ? (
            <p className="admin-muted">{t.logsLoading}</p>
          ) : (
            <div className="conv-detail">
              <div className="conv-detail-meta">
                <StatusPill tone={statusTone(openConversation.status)}>
                  {t[openConversation.status] || openConversation.status}
                </StatusPill>
                <StatusPill tone={outcomeTone(openConversation.outcome)}>
                  {openConversation.outcome ? t[openConversation.outcome] || openConversation.outcome : t.open}
                </StatusPill>
                <span className="admin-muted">
                  {t[openConversation.channel] || openConversation.channel} · {when(openConversation.started_at)}
                </span>
              </div>
              <p className="conv-detail-summary">{openConversation.summary?.trim() || t.logsNoSummary}</p>
              <p className="admin-muted">{t.logsSourcesStaff}</p>
              <p className="admin-muted">{fill(t.logsMessageCount, { n: detail.messages.length })}</p>
              <ul className="admin-thread">
                {detail.messages.map((turn) => (
                  <li key={turn.id} className={turn.role === 'operator' ? 'bubble-operator' : undefined}>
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
                          {t.outcome}: {turn.outcome ? t[turn.outcome] || turn.outcome : t.none}
                        </p>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Drawer>
      ) : null}
    </div>
  )
}
