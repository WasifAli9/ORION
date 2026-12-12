import { useEffect, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { staffFetch } from '../api'
import FilterBar from '../FilterBar'
import { ChartFrame, ChartTooltip, PageHeader } from '../ui'
import { fill, useAdminCopy, useChartTheme } from '../portal'

function day(date) {
  return date.toISOString().slice(0, 10)
}

function recentRange() {
  const end = new Date()
  const start = new Date(end)
  start.setDate(start.getDate() - 6)
  return { from: day(start), to: day(end) }
}

function titleCase(value) {
  return String(value || '')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function labelFor(t, key) {
  return t[key] || titleCase(key)
}

function shortDay(value) {
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function milliseconds(value) {
  return value == null ? '—' : `${Number(value).toLocaleString()} ms`
}

function paint(rows, colors, palette) {
  return rows.map((row, index) => ({
    ...row,
    fill: colors[row.key] || palette[index % palette.length],
  }))
}

export default function Analytics() {
  const t = useAdminCopy()
  const chart = useChartTheme()
  const axis = { axisLine: false, tickLine: false, tick: { fill: chart.tick, fontSize: 12 } }
  const initial = recentRange()
  const [channel, setChannel] = useState('web')
  const [from, setFrom] = useState(initial.from)
  const [to, setTo] = useState(initial.to)
  const [metrics, setMetrics] = useState(null)
  const [notice, setNotice] = useState('')
  const invalid = to < from
  const phone = channel === 'phone'
  const trend = phone ? [] : (metrics?.daily || []).map((row) => ({ day: shortDay(row.day), count: row.count }))
  const conversations = trend.reduce((sum, row) => sum + row.count, 0)
  const intents = paint(
    phone ? [] : (metrics?.intents || []).map((row) => ({ key: row.key, name: labelFor(t, row.key), count: row.count })),
    {},
    chart.palette,
  )
  const outcomes = paint(
    phone ? [] : (metrics?.outcomes || []).map((row) => ({ key: row.key, name: labelFor(t, row.key), count: row.count })),
    chart.outcomes,
    chart.palette,
  )
  const stages = paint(
    phone ? [] : (metrics?.latency?.stages || []).map((row) => ({ key: row.key, name: labelFor(t, row.key), ms: row.ms })),
    chart.stages,
    chart.palette,
  )
  const summary = phone ? t.notMeasured : fill(t.liveRows, { n: conversations })
  const latency = metrics?.latency

  useEffect(() => {
    if (invalid) return undefined
    const params = new URLSearchParams({ from, to })
    let stop = false
    staffFetch(`/api/metrics?${params}`)
      .then((body) => {
        if (!stop) setMetrics(body)
      })
      .catch((error) => setNotice(error.message))
    return () => {
      stop = true
    }
  }, [from, to, invalid])

  return (
    <div className="admin-grid">
      <PageHeader title={t.analyticsTitle} body={t.analyticsBody}>
        <FilterBar
          fields={[
            {
              key: 'from',
              label: t.from,
              type: 'date',
              value: from,
              onChange: setFrom,
              ignoreActive: true,
            },
            {
              key: 'to',
              label: t.to,
              type: 'date',
              value: to,
              onChange: setTo,
              ignoreActive: true,
            },
            {
              key: 'channel',
              label: t.channel,
              type: 'select',
              value: channel,
              onChange: setChannel,
              idleValue: 'web',
              options: [
                { value: 'web', label: t.web },
                { value: 'phone', label: t.phone },
              ],
            },
          ]}
          onClear={() => {
            const range = recentRange()
            setFrom(range.from)
            setTo(range.to)
            setChannel('web')
          }}
        />
        {invalid ? <p role="alert">{t.rangeInvalid}</p> : null}
        {notice ? <p role="status">{notice}</p> : null}
      </PageHeader>
      {invalid ? null : phone ? (
        <section className="admin-card admin-span">
          <p>{t.notMeasured}</p>
        </section>
      ) : (
        <>
          <div className="analytics-stats">
            <Stat label={t.metricConversations} value={conversations} detail={summary} color={chart.line} />
            <Stat label="P50" value={milliseconds(latency?.p50)} detail={latency?.n ? fill(t.timedRows, { n: latency.n }) : ''} color="#3378B3" />
            <Stat label="P90" value={milliseconds(latency?.p90)} color="#B49A66" />
            <Stat label="P95" value={milliseconds(latency?.p95)} color="#2E8B75" />
          </div>
          <div className="admin-span">
            <ChartFrame title={t.trend} summary={summary}>
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={trend} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="conversation-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3378B3" stopOpacity={0.38} />
                      <stop offset="100%" stopColor="#3378B3" stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke={chart.grid} />
                  <XAxis dataKey="day" {...axis} />
                  <YAxis allowDecimals={false} width={36} {...axis} />
                  <Tooltip content={ChartTooltip} />
                  <Area
                    type="monotone"
                    dataKey="count"
                    name={t.chartCount}
                    stroke={chart.line}
                    strokeWidth={2.5}
                    fill="url(#conversation-fill)"
                    dot={{ r: 4, fill: '#B49A66', stroke: chart.line, strokeWidth: 2 }}
                    animationDuration={900}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ChartFrame>
          </div>
          <div className="admin-wide">
            <ChartFrame title={t.byIntent}>
              {intents.length ? <ColumnChart rows={intents} name={t.chartCount} axis={axis} grid={chart.grid} /> : <p className="admin-muted">{t.none}</p>}
            </ChartFrame>
          </div>
          <div className="admin-wide">
            <ChartFrame title={t.byOutcome}>
              {outcomes.length ? <OutcomeDonut rows={outcomes} caption={t.chartCount} /> : <p className="admin-muted">{t.none}</p>}
            </ChartFrame>
          </div>
          <div className="admin-span">
            <ChartFrame title={t.latency} summary={latency?.n ? fill(t.timedRows, { n: latency.n }) : t.notMeasured}>
              {stages.length ? <StageMeters rows={stages} /> : <p className="admin-muted">{t.none}</p>}
            </ChartFrame>
          </div>
        </>
      )}
    </div>
  )
}

function Stat({ label, value, detail, color }) {
  return (
    <article className="admin-card analytics-stat" style={{ '--stat': color }}>
      <p className="admin-metric-label">{label}</p>
      <p className="admin-metric-value">{value}</p>
      {detail ? <p className="admin-muted">{detail}</p> : null}
    </article>
  )
}

function ColumnChart({ rows, name, axis, grid }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={rows} margin={{ top: 22, right: 8, left: 0, bottom: 4 }}>
        <CartesianGrid vertical={false} stroke={grid} />
        <XAxis dataKey="name" interval={0} {...axis} />
        <YAxis allowDecimals={false} width={32} {...axis} />
        <Tooltip content={ChartTooltip} />
        <Bar dataKey="count" name={name} maxBarSize={56} radius={[8, 8, 0, 0]} animationDuration={800}>
          {rows.map((row) => (
            <Cell key={row.key} fill={row.fill} />
          ))}
          <LabelList dataKey="count" position="top" fill={axis.tick.fill} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

function OutcomeDonut({ rows, caption }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0)
  return (
    <div className="analytics-donut">
      <div className="analytics-donut-ring">
        <ResponsiveContainer width="100%" height={240}>
          <PieChart>
            <Pie data={rows} dataKey="count" nameKey="name" innerRadius={68} outerRadius={94} paddingAngle={2} animationDuration={800} stroke="none">
              {rows.map((row) => (
                <Cell key={row.key} fill={row.fill} />
              ))}
            </Pie>
            <Tooltip content={ChartTooltip} />
          </PieChart>
        </ResponsiveContainer>
        <div className="analytics-donut-center">
          <b>{total.toLocaleString()}</b>
          <span>{caption}</span>
        </div>
      </div>
      <ul className="analytics-legend">
        {rows.map((row) => (
          <li key={row.key}>
            <i style={{ background: row.fill }} />
            <span>{row.name}</span>
            <b>{row.count.toLocaleString()}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

function StageMeters({ rows }) {
  const max = Math.max(...rows.map((row) => row.ms), 1)
  const signature = rows.map((row) => `${row.key}:${row.ms}`).join('|')
  const [grown, setGrown] = useState(false)

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      setGrown(true)
      return undefined
    }
    setGrown(false)
    const frame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setGrown(true))
    })
    return () => window.cancelAnimationFrame(frame)
  }, [signature])

  return (
    <ul className="analytics-meters">
      {rows.map((row) => (
        <li key={row.key}>
          <span>{row.name}</span>
          <span className="analytics-meter">
            <i style={{ width: grown ? `${row.ms > 0 ? Math.max((row.ms / max) * 100, 2) : 0}%` : '0%', background: row.fill }} />
          </span>
          <b>{row.ms.toLocaleString()}</b>
        </li>
      ))}
    </ul>
  )
}
