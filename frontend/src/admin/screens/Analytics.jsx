import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { INTENT_COUNTS, LATENCY_STAGES, OUTCOME_COUNTS, TREND } from '../sampleData'
import { ChartFrame, sampleLine } from '../ui'
import { useAdminCopy } from '../portal'

export default function Analytics() {
  const t = useAdminCopy()
  const [channel, setChannel] = useState('both')
  const [from, setFrom] = useState('2026-12-02')
  const [to, setTo] = useState('2026-12-08')
  const invalid = to < from
  const trend = useMemo(
    () =>
      TREND.map((row) => ({
        day: row.day,
        count: channel === 'web' ? row.web : channel === 'phone' ? row.phone : row.web + row.phone,
      })),
    [channel],
  )
  const channelBars = [
    { name: t.web, count: TREND.reduce((sum, row) => sum + row.web, 0) },
    { name: t.phone, count: TREND.reduce((sum, row) => sum + row.phone, 0) },
  ].filter((row) => channel === 'both' || (channel === 'web' ? row.name === t.web : row.name === t.phone))
  const n = trend.reduce((sum, row) => sum + row.count, 0)
  const summary = `${sampleLine(t, n)} · ${from} – ${to}`

  return (
    <div className="admin-grid">
      <header className="admin-card admin-span">
        <h1>{t.analyticsTitle}</h1>
        <p className="admin-muted">{t.analyticsBody}</p>
        <div className="admin-row">
          <label>
            {t.from}
            <input className="admin-input" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label>
            {t.to}
            <input className="admin-input" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </label>
          <label>
            {t.channel}
            <select className="admin-input" value={channel} onChange={(event) => setChannel(event.target.value)}>
              <option value="both">{t.both}</option>
              <option value="web">{t.web}</option>
              <option value="phone">{t.phone}</option>
            </select>
          </label>
        </div>
        {invalid ? <p role="alert">{t.rangeInvalid}</p> : null}
      </header>
      {invalid ? null : (
        <>
          <div className="admin-wide">
            <ChartFrame title={t.trend} summary={summary}>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={trend}>
                  <CartesianGrid />
                  <XAxis dataKey="day" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="count" stroke="#B49A66" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </ChartFrame>
          </div>
          <div className="admin-wide">
            <ChartFrame title={t.byChannel} summary={summary}>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={channelBars}>
                  <CartesianGrid />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#7BA3C9" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartFrame>
          </div>
          <div className="admin-wide">
            <ChartFrame title={t.byIntent} summary={sampleLine(t, INTENT_COUNTS.reduce((sum, row) => sum + row.count, 0))}>
              <ul className="admin-legend">
                {INTENT_COUNTS.map((row) => (
                  <li key={row.key}>
                    <span>{t[row.key]}</span>
                    <strong>{row.count}</strong>
                  </li>
                ))}
              </ul>
            </ChartFrame>
          </div>
          <div className="admin-wide">
            <ChartFrame title={t.byOutcome} summary={sampleLine(t, OUTCOME_COUNTS.reduce((sum, row) => sum + row.count, 0))}>
              <ul className="admin-legend">
                {OUTCOME_COUNTS.map((row) => (
                  <li key={row.key}>
                    <span>{t[row.key]}</span>
                    <strong>{row.count}</strong>
                  </li>
                ))}
              </ul>
            </ChartFrame>
          </div>
          <div className="admin-span">
            <ChartFrame title={t.latency} summary={t.latencyNote}>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={LATENCY_STAGES.map((row) => ({ name: row.key, ms: row.ms }))}>
                  <CartesianGrid />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="ms" fill="#B49A66" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
              <ul className="admin-legend">
                {LATENCY_STAGES.map((row) => (
                  <li key={row.key}>
                    <span>{row.key}</span>
                    <strong>{row.ms} ms</strong>
                  </li>
                ))}
              </ul>
            </ChartFrame>
          </div>
        </>
      )}
    </div>
  )
}
