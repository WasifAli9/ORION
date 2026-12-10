import { useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CONFIDENCE_BANDS, HIGH_CONFIDENCE_ERRORS, RELIABILITY, TASK_TOTALS, THRESHOLDS } from '../sampleData'
import { ChartFrame, ChartTooltip, PageHeader, sampleLine } from '../ui'
import { localize, percent, useAdminCopy, useChartTheme, usePortal } from '../portal'

export default function ConfidenceReport() {
  const t = useAdminCopy()
  const { locale } = usePortal()
  const chart = useChartTheme()
  const [threshold, setThreshold] = useState(0.6)
  const point = THRESHOLDS.reduce((best, row) => (Math.abs(row.threshold - threshold) < Math.abs(best.threshold - threshold) ? row : best))
  const applicable = TASK_TOTALS.successful + TASK_TOTALS.partial + TASK_TOTALS.failed + TASK_TOTALS.escalated
  const bandN = CONFIDENCE_BANDS.reduce((sum, row) => sum + row.n, 0)

  return (
    <div className="admin-grid">
      <PageHeader title={t.confTitle} body={t.confBody} />
      <section className="admin-card admin-wide">
        <h2 className="admin-card-title">{t.band}</h2>
        <p className="admin-muted">{sampleLine(t, bandN)}</p>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{t.band}</th>
                <th>n</th>
                <th>{t.accuracy}</th>
                <th>{t.errorRate}</th>
              </tr>
            </thead>
            <tbody>
              {CONFIDENCE_BANDS.map((row) => (
                <tr key={row.band}>
                  <td>{row.band}</td>
                  <td>{row.n}</td>
                  <td>{percent(Math.round(row.accuracy * row.n), row.n)}</td>
                  <td>{percent(Math.round(row.error * row.n), row.n)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="admin-card admin-wide">
        <h2 className="admin-card-title">{t.ece}</h2>
        <p className="admin-metric-value">{t.eceValue}</p>
        <p className="admin-muted">{sampleLine(t, bandN)}</p>
        <h2 className="admin-card-title">{t.brier}</h2>
        <p className="admin-metric-value">{t.brierValue}</p>
      </section>
      <div className="admin-span">
        <ChartFrame title={t.reliability} summary={sampleLine(t, bandN)}>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={RELIABILITY}>
              <CartesianGrid stroke={chart.grid} />
              <XAxis dataKey="band" tick={{ fill: chart.tick, fontSize: 12 }} />
              <YAxis unit="%" tick={{ fill: chart.tick, fontSize: 12 }} />
              <Tooltip content={ChartTooltip} />
              <Line type="monotone" dataKey="accuracy" stroke="#2E8B75" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </ChartFrame>
      </div>
      <section className="admin-card admin-wide">
        <h2 className="admin-card-title">{t.tasks}</h2>
        <p className="admin-muted">{t.taskFormula}</p>
        <p className="admin-metric-value">{percent(TASK_TOTALS.successful, applicable)}</p>
        <ul className="admin-legend">
          <li>
            <span>{t.successful}</span>
            <strong>{TASK_TOTALS.successful}</strong>
          </li>
          <li>
            <span>{t.partialTask}</span>
            <strong>{TASK_TOTALS.partial}</strong>
          </li>
          <li>
            <span>{t.failedTask}</span>
            <strong>{TASK_TOTALS.failed}</strong>
          </li>
          <li>
            <span>{t.escalatedTask}</span>
            <strong>{TASK_TOTALS.escalated}</strong>
          </li>
        </ul>
        <p className="admin-muted">{sampleLine(t, applicable)}</p>
      </section>
      <section className="admin-card admin-wide">
        <h2 className="admin-card-title">{t.highConf}</h2>
        <ul className="admin-list">
          {HIGH_CONFIDENCE_ERRORS.map((item) => (
            <li key={item.id}>
              <span>
                <strong>{item.id}</strong>
                <span className="admin-muted">{item.kind === 'high-wrong' ? t.highWrong : t.lowRight}</span>
                <span>{localize(item.note, locale)}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="admin-card admin-span">
        <h2 className="admin-card-title">{t.threshold}</h2>
        <p className="admin-muted">{t.devOnly}</p>
        <label>
          {threshold.toFixed(1)}
          <input
            className="admin-range"
            type="range"
            min="0.4"
            max="0.8"
            step="0.1"
            value={threshold}
            onChange={(event) => setThreshold(Number(event.target.value))}
          />
        </label>
        <p>
          {t.coverage}: {point.coverage}% · {t.errorRate}: {point.error}%
        </p>
      </section>
    </div>
  )
}
