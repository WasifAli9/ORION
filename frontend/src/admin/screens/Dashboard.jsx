import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  BarChart3,
  Clock3,
  Frown,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react'
import {
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const TREND_COLORS = {
  conversations: '#3B82F6',
  verified: '#14B8A6',
  escalations: '#EF4444',
}
import { staffFetch } from '../api'
import { caseStage, needsAccept, stageTone, withStaff } from '../escalationState'
import { Drawer, IconButton, StatusPill, when } from '../ui'
import { fill, percent, useAdminCopy, useChartTheme, usePortal } from '../portal'

function shortDay(day) {
  if (!day) return ''
  const parts = String(day).split('-')
  if (parts.length < 3) return day
  return `${parts[1]}/${parts[2]}`
}

function outcomeCount(rows, key) {
  return (rows || []).find((row) => row.key === key)?.count || 0
}

function OutcomeRing({ rows, t }) {
  const chart = useChartTheme()
  const slices = rows
    .filter((row) => row.count > 0)
    .map((row) => ({
      key: row.key,
      name: t[row.key] || row.key,
      count: row.count,
      fill: chart.outcomes[row.key] || chart.palette[0],
    }))
  const total = slices.reduce((sum, row) => sum + row.count, 0)
  if (!total) return <p className="admin-muted">{t.none}</p>
  return (
    <div className="sentiment-panel">
      <div className="sentiment-ring">
        <ResponsiveContainer width="100%" height={180} minWidth={0}>
          <PieChart>
            <Pie
              data={slices}
              dataKey="count"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius="58%"
              outerRadius="82%"
              paddingAngle={2}
              stroke="none"
              isAnimationActive
              animationBegin={80}
              animationDuration={900}
              animationEasing="ease-out"
            >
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
        {slices.map((slice, index) => {
          const pct = Math.round((slice.count / total) * 100)
          return (
            <li key={slice.key}>
              <span className="sentiment-swatch" style={{ background: slice.fill }} />
              <span>{slice.name}</span>
              <strong>{slice.count}</strong>
              <span className="sentiment-track">
                <span
                  className="sentiment-fill"
                  style={{
                    '--fill': `${pct}%`,
                    background: slice.fill,
                    animationDelay: `${180 + index * 90}ms`,
                  }}
                />
              </span>
            </li>
          )
        })}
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

function Kpi({ tone, label, value, detail, icon: Icon }) {
  return (
    <article className={`ops-kpi ops-kpi-${tone}`}>
      <div className="ops-kpi-top">
        <span className="ops-kpi-label">{label}</span>
        {Icon ? (
          <span className="ops-kpi-icon" aria-hidden="true">
            <Icon size={16} strokeWidth={1.75} />
          </span>
        ) : null}
      </div>
      <p className="ops-kpi-value">{value}</p>
      <p className="ops-kpi-detail">{detail}</p>
    </article>
  )
}

export default function Dashboard() {
  const t = useAdminCopy()
  const { locale } = usePortal()
  const chart = useChartTheme()
  const [period, setPeriod] = useState('week')
  const [from, setFrom] = useState('2026-12-01')
  const [to, setTo] = useState('2026-12-08')
  const [metrics, setMetrics] = useState(null)
  const [queueTab, setQueueTab] = useState('needs')
  const [openId, setOpenId] = useState(null)
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const [acceptingId, setAcceptingId] = useState(null)
  const [tick, setTick] = useState(0)
  const hour = new Date().getHours()
  const greet = hour < 12 ? t.greetMorning : hour < 17 ? t.greetAfternoon : t.greetEvening
  const invalidRange = period === 'custom' && to < from
  const selected = metrics?.recent?.find((item) => item.id === openId)

  useEffect(() => {
    if (invalidRange) return undefined
    let cancelled = false
    const range = rangeFor(period, from, to)
    const params = new URLSearchParams(range)
    setLoading(true)
    setNotice('')
    staffFetch(`/api/metrics?${params}`)
      .then((body) => {
        if (!cancelled) setMetrics(body)
      })
      .catch((error) => {
        if (!cancelled) setNotice(error.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [period, from, to, invalidRange, tick])

  const conversations = metrics?.conversations || 0
  const escalations = metrics?.escalations || 0
  const openSessions = metrics?.open_sessions ?? 0
  const verified = outcomeCount(metrics?.outcomes, 'verified')
  const cannotConfirm = outcomeCount(metrics?.outcomes, 'cannot_confirm')
  const handed = outcomeCount(metrics?.outcomes, 'escalate')
  const p50 = metrics?.latency?.p50
  const latencyN = metrics?.latency?.n || 0
  const recent = metrics?.recent || []
  const pendingQueue = recent.filter(needsAccept)
  const openQueue = recent.filter((item) => needsAccept(item) || withStaff(item))
  const high = pendingQueue.filter((item) => item.priority === 'high')
  const queue = queueTab === 'high' ? high : queueTab === 'all' ? openQueue : pendingQueue
  const attentionCount = pendingQueue.length
  const attentionHigh = high.length

  useEffect(() => {
    if (metrics == null) return
    if (pendingQueue.length === 0 && queueTab === 'needs') {
      setQueueTab('all')
    }
  }, [metrics, pendingQueue.length, queueTab])

  async function acceptCase(id) {
    setAcceptingId(id)
    try {
      await staffFetch(`/api/escalations/${id}/accept`, { method: 'POST' })
      setNotice(t.youOwn)
      setTick((value) => value + 1)
    } catch (error) {
      setNotice(error.message)
    } finally {
      setAcceptingId(null)
    }
  }

  const trend = useMemo(
    () =>
      (metrics?.daily || []).map((row) => ({
        day: shortDay(row.day),
        conversations: row.conversations ?? row.count ?? 0,
        verified: row.verified ?? 0,
        escalations: row.escalations ?? 0,
      })),
    [metrics],
  )

  return (
    <div className="ops-dash">
      <header className="ops-head admin-card">
        <div>
          <p className="ops-eyebrow">{t.opsWorkspace}</p>
          <h1>{t.opsTitle}</h1>
          <p className="admin-muted">
            {greet}
            {locale === 'ur' ? '۔' : '.'} {t.dashIntro}
          </p>
        </div>
        <div className="ops-head-tools">
          <label className="ops-filter">
            <span className="sr-only">{t.period}</span>
            <select className="admin-input" value={period} onChange={(event) => setPeriod(event.target.value)}>
              <option value="today">{t.today}</option>
              <option value="week">{t.week}</option>
              <option value="month">{t.month}</option>
              <option value="custom">{t.custom}</option>
            </select>
          </label>
          {period === 'custom' ? (
            <>
              <input className="admin-input" type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label={t.from} />
              <input className="admin-input" type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label={t.to} />
            </>
          ) : null}
          <IconButton
            icon={RefreshCw}
            label={t.refresh}
            className={loading ? 'ops-refresh is-spinning' : 'ops-refresh'}
            onClick={() => setTick((value) => value + 1)}
            disabled={loading || invalidRange}
          />
          <Link className="admin-icon-btn is-primary" to="/admin/analytics" title={t.openAnalytics} aria-label={t.openAnalytics}>
            <BarChart3 size={16} strokeWidth={1.85} aria-hidden="true" />
          </Link>
        </div>
      </header>

      {period === 'custom' && invalidRange ? <p className="admin-muted">{t.rangeInvalid}</p> : null}
      {notice ? (
        <p className="ops-notice" role="alert">
          {notice}
        </p>
      ) : null}

      {invalidRange ? null : (
        <>
          <section className="ops-kpis" aria-label={t.opsKpis}>
            <Kpi tone="info" icon={MessageSquare} label={t.metricConversations} value={conversations} detail={fill(t.liveRows, { n: conversations })} />
            <Kpi tone="brass" icon={PhoneCall} label={t.metricSessions} value={openSessions} detail={t.web} />
            <Kpi
              tone={escalations ? 'critical' : 'success'}
              icon={ShieldAlert}
              label={t.metricEscalationCount}
              value={escalations}
              detail={fill(t.liveRows, { n: escalations })}
            />
            <Kpi tone="warning" icon={ShieldAlert} label={t.metricEscalation} value={percent(escalations, conversations)} detail={t.opsOfConversations} />
            <Kpi
              tone="success"
              icon={Clock3}
              label={t.metricP50}
              value={p50 == null ? '—' : `${p50} ms`}
              detail={latencyN ? fill(t.liveRows, { n: latencyN }) : t.none}
            />
            <Kpi tone="muted" icon={Frown} label={t.metricNegative} value="—" detail={t.notMeasured} />
          </section>

          {attentionCount > 0 ? (
            <div className="ops-alert" role="status">
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                <strong>{fill(t.opsAlertTitle, { n: attentionCount })}</strong>
                <p>
                  {fill(t.opsAlertBody, {
                    high: attentionHigh,
                    handed,
                    cannot: cannotConfirm,
                  })}
                </p>
              </div>
              <Link className="admin-icon-btn" to="/admin/escalations" title={t.openEscalations} aria-label={t.openEscalations}>
                <ShieldAlert size={16} strokeWidth={1.85} aria-hidden="true" />
              </Link>
            </div>
          ) : null}

          <div className="ops-main">
            <section className="admin-card ops-queue">
              <div className="ops-queue-head">
                <div>
                  <h2 className="admin-card-title">{t.opsActionRequired}</h2>
                  <p className="admin-muted">{t.opsActionBody}</p>
                  <ol className="ops-flow-steps">
                    <li>{t.nextAccept}</li>
                    <li>{t.nextChat}</li>
                    <li>{t.nextResolve}</li>
                  </ol>
                </div>
                <div className="ops-tabs" role="tablist" aria-label={t.opsActionRequired}>
                  <button
                    type="button"
                    id="ops-tab-needs"
                    role="tab"
                    aria-selected={queueTab === 'needs'}
                    aria-controls="ops-panel-queue"
                    className={queueTab === 'needs' ? 'is-on' : ''}
                    onClick={() => setQueueTab('needs')}
                  >
                    {t.opsTabNeedsAccept} ({pendingQueue.length})
                  </button>
                  <button
                    type="button"
                    id="ops-tab-all"
                    role="tab"
                    aria-selected={queueTab === 'all'}
                    aria-controls="ops-panel-queue"
                    className={queueTab === 'all' ? 'is-on' : ''}
                    onClick={() => setQueueTab('all')}
                  >
                    {t.opsTabAll} ({openQueue.length})
                  </button>
                  <button
                    type="button"
                    id="ops-tab-high"
                    role="tab"
                    aria-selected={queueTab === 'high'}
                    aria-controls="ops-panel-queue"
                    className={queueTab === 'high' ? 'is-on' : ''}
                    onClick={() => setQueueTab('high')}
                  >
                    {t.opsTabHigh} ({high.length})
                  </button>
                </div>
              </div>
              <div
                id="ops-panel-queue"
                role="tabpanel"
                aria-labelledby={queueTab === 'high' ? 'ops-tab-high' : queueTab === 'all' ? 'ops-tab-all' : 'ops-tab-needs'}
              >
                {queue.length === 0 ? (
                  <p className="admin-muted">{queueTab === 'needs' ? t.noPendingCases : t.none}</p>
                ) : (
                  <ul className="ops-queue-list">
                    {queue.map((item) => {
                      const stage = caseStage(item)
                      const waiting = needsAccept(item)
                      return (
                        <li key={item.id}>
                          <div className={`ops-queue-item${waiting ? ' is-needs-accept' : ''}${item.priority === 'high' ? ' is-high' : ''}`}>
                            <button type="button" className="ops-queue-main" onClick={() => setOpenId(item.id)}>
                              <span className="ops-queue-mark" aria-hidden="true">
                                <ShieldAlert size={16} />
                              </span>
                              <span className="ops-queue-copy">
                                <strong>C-{item.id}</strong>
                                <span className="admin-muted">
                                  {when(item.created_at)} · {t[item.channel] || item.channel} · {t[item.trigger] || item.trigger}
                                </span>
                                {item.summary ? <span className="ops-queue-summary">{item.summary}</span> : null}
                                <span className="ops-queue-owner">
                                  {item.owner_email ? fill(t.ownedBy, { email: item.owner_email }) : t.unassigned}
                                </span>
                              </span>
                            </button>
                            <div className="ops-queue-meta">
                              <StatusPill tone={stageTone(stage)}>{t[stage] || stage}</StatusPill>
                              {item.priority === 'high' ? (
                                <StatusPill tone="critical">{t.high}</StatusPill>
                              ) : (
                                <StatusPill tone="warning">{t[item.priority] || item.priority}</StatusPill>
                              )}
                              {waiting ? (
                                <button
                                  type="button"
                                  className="admin-btn ops-queue-accept"
                                  disabled={acceptingId === item.id}
                                  onClick={() => acceptCase(item.id)}
                                >
                                  {t.acceptAndOpen}
                                </button>
                              ) : (
                                <Link className="admin-btn ops-queue-accept is-ghost" to="/admin/live">
                                  {t.openLiveForCase}
                                </Link>
                              )}
                            </div>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
              <div className="ops-queue-foot">
                <Link to="/admin/escalations">{t.openEscalations}</Link>
                <Link to="/admin/live">{t.openLive}</Link>
              </div>
            </section>

            <aside className="ops-side">
              <section className="admin-card ops-outcome">
                <h2 className="admin-card-title">{t.byOutcome}</h2>
                <OutcomeRing rows={metrics?.outcomes || []} t={t} />
              </section>
            </aside>
          </div>

          <div className="ops-charts">
            <section className="admin-card">
              <h2 className="admin-card-title">{t.opsTrend}</h2>
              {trend.length === 0 ? (
                <p className="admin-muted">{t.none}</p>
              ) : (
                <div className="ops-chart admin-chart">
                  <ResponsiveContainer width="100%" height={260}>
                    <LineChart data={trend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid stroke={chart.grid} strokeDasharray="4 4" />
                      <XAxis dataKey="day" tick={{ fill: chart.tick, fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fill: chart.tick, fontSize: 12 }} axisLine={false} tickLine={false} width={28} />
                      <Tooltip />
                      <Legend verticalAlign="bottom" height={32} iconType="circle" wrapperStyle={{ fontSize: 13, color: chart.legend }} />
                      <Line
                        type="monotone"
                        dataKey="conversations"
                        name={t.trendConversations}
                        stroke={TREND_COLORS.conversations}
                        strokeWidth={2.5}
                        dot={{ r: 4, strokeWidth: 2, fill: '#fff', stroke: TREND_COLORS.conversations }}
                        activeDot={{ r: 5 }}
                        isAnimationActive
                        animationBegin={100}
                        animationDuration={1100}
                        animationEasing="ease-out"
                      />
                      <Line
                        type="monotone"
                        dataKey="verified"
                        name={t.trendVerified}
                        stroke={TREND_COLORS.verified}
                        strokeWidth={2.5}
                        dot={{ r: 4, strokeWidth: 2, fill: '#fff', stroke: TREND_COLORS.verified }}
                        activeDot={{ r: 5 }}
                        isAnimationActive
                        animationBegin={220}
                        animationDuration={1100}
                        animationEasing="ease-out"
                      />
                      <Line
                        type="monotone"
                        dataKey="escalations"
                        name={t.trendEscalations}
                        stroke={TREND_COLORS.escalations}
                        strokeWidth={2.5}
                        dot={{ r: 4, strokeWidth: 2, fill: '#fff', stroke: TREND_COLORS.escalations }}
                        activeDot={{ r: 5 }}
                        isAnimationActive
                        animationBegin={340}
                        animationDuration={1100}
                        animationEasing="ease-out"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
            <section className="admin-card">
              <h2 className="admin-card-title">{t.opsSnapshot}</h2>
              <ul className="ops-snap">
                <li>
                  <span>{t.activeSessions}</span>
                  <strong>{openSessions}</strong>
                </li>
                <li>
                  <span>{t.verified}</span>
                  <strong>{verified}</strong>
                </li>
                <li>
                  <span>{t.cannot_confirm}</span>
                  <strong>{cannotConfirm}</strong>
                </li>
                <li>
                  <span>{t.escalate}</span>
                  <strong>{handed}</strong>
                </li>
              </ul>
            </section>
          </div>
        </>
      )}

      {selected ? (
        <Drawer title={`C-${selected.id}`} closeLabel={t.close} onClose={() => setOpenId(null)}>
          <p>{selected.summary || t.none}</p>
          <p>
            {t.status}: {t[caseStage(selected)] || t[selected.status] || selected.status}
          </p>
          <p>
            {t.priority}: {t[selected.priority] || selected.priority}
          </p>
          <p className="admin-muted">
            {selected.owner_email ? fill(t.ownedBy, { email: selected.owner_email }) : t.unassigned}
          </p>
          <div className="admin-row">
            {needsAccept(selected) ? (
              <button
                type="button"
                className="admin-btn"
                disabled={acceptingId === selected.id}
                onClick={() => acceptCase(selected.id)}
              >
                {t.acceptAndOpen}
              </button>
            ) : null}
            <Link className="admin-btn is-ghost" to="/admin/live">
              {t.openLiveForCase}
            </Link>
            <Link className="admin-btn is-ghost" to="/admin/escalations">
              {t.openEscalations}
            </Link>
          </div>
        </Drawer>
      ) : null}
    </div>
  )
}
