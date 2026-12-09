import { useEffect, useState } from 'react'
import { MessageSquare, PhoneCall, ShieldAlert, Frown } from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'
import { staffFetch } from '../api'
import { Drawer, MetricTile, PageHeader, StatusPill, when } from '../ui'
import { fill, percent, useAdminCopy, usePortal } from '../portal'

const OUTCOME_COLOR = {
  unknown: '#30445B',
  small_talk: '#B49A66',
  fixed: '#2E8B75',
  escalate: '#3378B3',
  cannot_confirm: '#D94F4F',
  verified: '#6E5428',
  customer_ended: '#17263D',
  operator_ended: '#7BA3C9',
  inactive: '#8A8172',
}

function OutcomeRing({ rows, t }) {
  const slices = rows
    .filter((row) => row.count > 0)
    .map((row) => ({
      key: row.key,
      name: t[row.key] || row.key,
      count: row.count,
      fill: OUTCOME_COLOR[row.key] || '#30445B',
    }))
  const total = slices.reduce((sum, row) => sum + row.count, 0)
  if (!total) return <p className="admin-muted">{t.none}</p>
  return (
    <div className="sentiment-panel">
      <div className="sentiment-ring">
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie data={slices} dataKey="count" nameKey="name" innerRadius={68} outerRadius={90} paddingAngle={2} stroke="none">
              {slices.map((slice) => (
                <Cell key={slice.key} fill={slice.fill} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="sentiment-center">
          <strong>{total}</strong>
          <span>{t.chartCount}</span>
        </div>
      </div>
      <ul className="sentiment-key">
        {slices.map((slice) => (
          <li key={slice.key}>
            <span className="sentiment-swatch" style={{ background: slice.fill }} />
            <span>{slice.name}</span>
            <strong>{slice.count}</strong>
            <span className="sentiment-track">
              <span style={{ width: `${Math.round((slice.count / total) * 100)}%`, background: slice.fill }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function rangeFor(period, from, to) {
  const today = new Date()
  const end = today.toISOString().slice(0, 10)
  if (period === 'custom') return { from, to }
  const start = new Date(today)
  if (period === 'week') start.setDate(start.getDate() - 6)
  if (period === 'month') start.setDate(start.getDate() - 29)
  if (period === 'today') return { from: end, to: end }
  return { from: start.toISOString().slice(0, 10), to: end }
}

export default function Dashboard() {
  const t = useAdminCopy()
  const { locale } = usePortal()
  const [period, setPeriod] = useState('today')
  const [from, setFrom] = useState('2026-12-01')
  const [to, setTo] = useState('2026-12-08')
  const [metrics, setMetrics] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [notice, setNotice] = useState('')
  const hour = new Date().getHours()
  const greet = hour < 12 ? t.greetMorning : hour < 17 ? t.greetAfternoon : t.greetEvening
  const invalidRange = period === 'custom' && to < from
  const selected = metrics?.recent?.find((item) => item.id === openId)

  useEffect(() => {
    if (invalidRange) return undefined
    const range = rangeFor(period, from, to)
    const params = new URLSearchParams(range)
    let stop = false
    staffFetch(`/api/metrics?${params}`)
      .then((body) => {
        if (!stop) setMetrics(body)
      })
      .catch((error) => setNotice(error.message))
    return () => {
      stop = true
    }
  }, [period, from, to, invalidRange])

  const conversations = metrics?.conversations || 0
  const escalations = metrics?.escalations || 0

  return (
    <div className="admin-grid">
      <PageHeader title={t.navDashboard} body={`${greet}${locale === 'ur' ? '۔' : '.'} ${t.dashIntro}`}>
        <div className="admin-row">
          <label>
            {t.period}
            <select className="admin-input" value={period} onChange={(event) => setPeriod(event.target.value)}>
              <option value="today">{t.today}</option>
              <option value="week">{t.week}</option>
              <option value="month">{t.month}</option>
              <option value="custom">{t.custom}</option>
            </select>
          </label>
          {period === 'custom' ? (
            <>
              <label>
                {t.from}
                <input className="admin-input" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
              </label>
              <label>
                {t.to}
                <input className="admin-input" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
              </label>
            </>
          ) : null}
        </div>
        {period === 'custom' ? <p className="admin-muted">{invalidRange ? t.rangeInvalid : t.customNote}</p> : null}
        {notice ? <p role="status">{notice}</p> : null}
      </PageHeader>
      {invalidRange ? null : (
        <>
          <MetricTile icon={MessageSquare} label={t.metricConversations} value={conversations} detail={fill(t.liveRows, { n: conversations })} />
          <MetricTile icon={PhoneCall} label={t.metricSessions} value={metrics?.open_sessions ?? 0} detail={t.web} />
          <MetricTile icon={ShieldAlert} label={t.metricEscalation} value={percent(escalations, conversations)} detail={fill(t.liveRows, { n: escalations })} />
          <MetricTile icon={Frown} label={t.metricNegative} value="—" detail={t.notMeasured} />
          <section className="admin-card admin-wide">
            <h2 className="admin-card-title">{t.byOutcome}</h2>
            <OutcomeRing rows={metrics?.outcomes || []} t={t} />
          </section>
          <section className="admin-card admin-wide">
            <h2 className="admin-card-title">{t.recentEscalations}</h2>
            {(metrics?.recent || []).length === 0 ? (
              <p className="admin-muted">{t.none}</p>
            ) : (
              <ul className="admin-list">
                {metrics.recent.map((item) => (
                  <li key={item.id}>
                    <button type="button" className="admin-list-btn" onClick={() => setOpenId(item.id)}>
                      <span>
                        <strong>C-{item.id}</strong>
                        <span className="admin-muted">
                          {when(item.created_at)} · {t[item.channel] || item.channel} · {t[item.trigger] || item.trigger}
                        </span>
                      </span>
                      <StatusPill tone={item.priority === 'high' ? 'critical' : 'warning'}>{t[item.priority] || item.priority}</StatusPill>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="admin-card admin-span">
            <h2 className="admin-card-title">{t.activeSessions}</h2>
            <p>{metrics?.open_sessions ?? 0}</p>
          </section>
        </>
      )}
      {selected ? (
        <Drawer title={`C-${selected.id}`} closeLabel={t.close} onClose={() => setOpenId(null)}>
          <p>{selected.summary || t.none}</p>
          <p>
            {t.status}: {t[selected.status] || selected.status}
          </p>
        </Drawer>
      ) : null}
    </div>
  )
}
