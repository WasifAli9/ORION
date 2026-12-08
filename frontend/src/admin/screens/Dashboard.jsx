import { useEffect, useMemo, useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { ACTIVE_SESSIONS, ESCALATIONS, PERIODS, cloneSample } from '../sampleData'
import { Drawer, MetricTile, SampleMark, StatusPill, sampleLine } from '../ui'
import { fill, formatDuration, localize, percent, useAdminCopy, usePortal } from '../portal'

const COLORS = { positive: '#2E8B75', neutral: '#3378B3', negative: '#D94F4F' }

export default function Dashboard() {
  const t = useAdminCopy()
  const { locale } = usePortal()
  const [period, setPeriod] = useState('today')
  const [from, setFrom] = useState('2026-12-01')
  const [to, setTo] = useState('2026-12-08')
  const [sessions, setSessions] = useState(() => cloneSample(ACTIVE_SESSIONS))
  const [openId, setOpenId] = useState('')
  const hour = new Date().getHours()
  const greet = hour < 12 ? t.greetMorning : hour < 17 ? t.greetAfternoon : t.greetEvening
  const invalidRange = period === 'custom' && to < from
  const figures = PERIODS[period]
  const turnTotal = figures.turns.positive + figures.turns.neutral + figures.turns.negative
  const sentiment = useMemo(
    () => [
      { key: 'positive', name: t.positive, value: figures.turns.positive },
      { key: 'neutral', name: t.neutral, value: figures.turns.neutral },
      { key: 'negative', name: t.negative, value: figures.turns.negative },
    ],
    [figures, t.negative, t.neutral, t.positive],
  )
  const selected = ESCALATIONS.find((item) => item.id === openId)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSessions((rows) => rows.map((row) => ({ ...row, seconds: row.seconds + 5 })))
    }, 5000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <div className="admin-grid">
      <header className="admin-card admin-span">
        <p className="admin-kicker">{greet}</p>
        <h1>{t.navDashboard}</h1>
        <p className="admin-muted">{t.dashIntro}</p>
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
      </header>
      {invalidRange ? null : (
        <>
          <MetricTile label={t.metricConversations} value={figures.conversations} detail={sampleLine(t, figures.conversations)} />
          <MetricTile label={t.metricSessions} value={figures.sessions} detail={sampleLine(t, figures.sessions)} />
          <MetricTile
            label={t.metricEscalation}
            value={percent(figures.escalations, figures.conversations)}
            detail={sampleLine(t, figures.conversations)}
          />
          <MetricTile
            label={t.metricNegative}
            value={percent(figures.turns.negative, turnTotal)}
            detail={sampleLine(t, turnTotal)}
          />
          <section className="admin-card admin-wide">
            <div className="admin-row">
              <h2 className="admin-card-title">{t.sentimentTitle}</h2>
              <SampleMark>{sampleLine(t, turnTotal)}</SampleMark>
            </div>
            <div className="admin-chart" dir="ltr">
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={sentiment} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={3}>
                    {sentiment.map((entry) => (
                      <Cell key={entry.key} fill={COLORS[entry.key]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="admin-legend">
              {sentiment.map((entry) => (
                <li key={entry.key}>
                  <StatusPill tone={entry.key === 'positive' ? 'success' : entry.key === 'negative' ? 'critical' : 'info'}>
                    {entry.name}
                  </StatusPill>
                  <span>
                    {entry.value} · {percent(entry.value, turnTotal)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section className="admin-card admin-wide">
            <h2 className="admin-card-title">{t.recentEscalations}</h2>
            <ul className="admin-list">
              {ESCALATIONS.map((item) => (
                <li key={item.id}>
                  <button type="button" className="admin-list-btn" onClick={() => setOpenId(item.id)}>
                    <span>
                      <strong>{item.id}</strong>
                      <span className="admin-muted">
                        {item.at} · {t[item.channel]} · {t[item.trigger]}
                      </span>
                    </span>
                    <StatusPill tone={item.priority === 'high' ? 'critical' : 'warning'}>{t[item.priority]}</StatusPill>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section className="admin-card admin-span">
            <div className="admin-row">
              <h2 className="admin-card-title">{t.activeSessions}</h2>
              <p className="admin-muted">{t.refreshNote}</p>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>{t.channel}</th>
                    <th>{t.intent}</th>
                    <th>{t.sentiment}</th>
                    <th>{t.duration}</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((row) => (
                    <tr key={row.id}>
                      <td>{t[row.channel]}</td>
                      <td>{t[row.intent]}</td>
                      <td>{t[row.sentiment]}</td>
                      <td>{formatDuration(row.seconds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
      {selected ? (
        <Drawer title={selected.id} closeLabel={t.close} onClose={() => setOpenId('')}>
          <p className="admin-muted">{fill(t.sampleN, { n: 1 })}</p>
          <p>{localize(selected.summary, locale)}</p>
          <p>
            {t.status}: {t[selected.status] || selected.status}
          </p>
        </Drawer>
      ) : null}
    </div>
  )
}
