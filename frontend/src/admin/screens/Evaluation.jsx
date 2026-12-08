import { useState } from 'react'
import { COMPARISON, CONFIGS, DATASETS, SAMPLE_RUNS, SNAPSHOTS, cloneSample } from '../sampleData'
import { StatusPill, sampleLine } from '../ui'
import { fill, useAdminCopy } from '../portal'

function download(filename, contents, type) {
  const blob = new Blob([contents], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export default function Evaluation() {
  const t = useAdminCopy()
  const [datasets, setDatasets] = useState(() => cloneSample(DATASETS))
  const [importNote, setImportNote] = useState('')
  const [criteria, setCriteria] = useState([
    { name: 'Grounded answer', weight: 40 },
    { name: 'Disclosure', weight: 20 },
  ])
  const [draftCriterion, setDraftCriterion] = useState({ name: '', weight: 10 })
  const [version, setVersion] = useState(1)
  const [weightError, setWeightError] = useState('')
  const [runs, setRuns] = useState(() => cloneSample(SAMPLE_RUNS))
  const [form, setForm] = useState({
    dataset: DATASETS[0].name,
    partition: 'development',
    snapshot: SNAPSHOTS[0],
    scorecard: 'v1',
    configs: ['Hybrid'],
    tuning: false,
  })
  const [runError, setRunError] = useState('')

  function addCriterion(event) {
    event.preventDefault()
    if (!draftCriterion.name.trim() || Number(draftCriterion.weight) <= 0) {
      setWeightError(t.weightError)
      return
    }
    setCriteria((rows) => [...rows, { name: draftCriterion.name.trim(), weight: Number(draftCriterion.weight) }])
    setVersion((value) => value + 1)
    setDraftCriterion({ name: '', weight: 10 })
    setWeightError('')
  }

  function queueRun(event) {
    event.preventDefault()
    if (form.tuning && form.partition === 'held-out') {
      setRunError(t.tuningBlocked)
      return
    }
    if (!form.configs.length) return
    setRunError('')
    const id = `R-${20 + runs.length}`
    const total = 80
    const run = {
      id,
      dataset: form.dataset,
      partition: form.partition,
      snapshot: form.snapshot,
      scorecard: `v${version}`,
      configs: form.configs,
      status: 'Queued',
      done: 0,
      total,
      tuning: form.tuning,
    }
    setRuns((rows) => [run, ...rows])
    window.setTimeout(() => {
      setRuns((rows) => rows.map((item) => (item.id === id ? { ...item, status: 'Running', done: 20 } : item)))
    }, 400)
    window.setTimeout(() => {
      setRuns((rows) => rows.map((item) => (item.id === id ? { ...item, status: 'Completed', done: total } : item)))
    }, 1200)
  }

  function exportResults(kind) {
    const payload = {
      sample: true,
      n: 80,
      scorecard: `v${version}`,
      comparison: COMPARISON,
    }
    if (kind === 'json') {
      download('orion-sample-benchmark.json', JSON.stringify(payload, null, 2), 'application/json')
      return
    }
    const header = Object.keys(COMPARISON[0]).join(',')
    const lines = COMPARISON.map((row) => Object.values(row).join(','))
    download('orion-sample-benchmark.csv', [header, ...lines].join('\n'), 'text/csv')
  }

  return (
    <div className="admin-stack">
      <header className="admin-card">
        <h1>{t.evalTitle}</h1>
        <p className="admin-muted">{t.compareNote}</p>
      </header>
      <section className="admin-card">
        <h2 className="admin-card-title">{t.datasets}</h2>
        <ul className="admin-list">
          {datasets.map((item) => (
            <li key={item.id}>
              <span>
                <strong>{item.name}</strong>
                <span className="admin-muted">
                  v{item.version} · {item.languages} · {sampleLine(t, item.items)}
                </span>
              </span>
            </li>
          ))}
        </ul>
        <label className="admin-btn admin-btn-ghost">
          {t.importSet}
          <input
            className="sr-only"
            type="file"
            accept=".json,.csv,application/json,text/csv"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (!file) return
              const name = file.name.toLowerCase()
              if (!name.endsWith('.json') && !name.endsWith('.csv')) {
                setImportNote(t.importBad)
                return
              }
              setDatasets((rows) => [
                ...rows,
                { id: `ds-${rows.length + 1}`, name: file.name, version: '0.1', items: 80, languages: 'English, Urdu' },
              ])
              setImportNote(t.importOk)
            }}
          />
        </label>
        {importNote ? <p role="status">{importNote}</p> : null}
      </section>
      <section className="admin-card">
        <h2 className="admin-card-title">
          {t.scorecard} · v{version}
        </h2>
        <ul className="admin-list">
          {criteria.map((item) => (
            <li key={item.name}>
              <span>{item.name}</span>
              <strong>
                {t.weight} {item.weight}
              </strong>
            </li>
          ))}
        </ul>
        <form className="admin-row" onSubmit={addCriterion}>
          <input
            className="admin-input"
            aria-label={t.criterion}
            value={draftCriterion.name}
            onChange={(event) => setDraftCriterion({ ...draftCriterion, name: event.target.value })}
          />
          <input
            className="admin-input"
            aria-label={t.weight}
            type="number"
            min="1"
            value={draftCriterion.weight}
            onChange={(event) => setDraftCriterion({ ...draftCriterion, weight: event.target.value })}
          />
          <button type="submit" className="admin-btn">
            {t.addCriterion}
          </button>
        </form>
        {weightError ? <p role="alert">{weightError}</p> : null}
      </section>
      <section className="admin-card">
        <h2 className="admin-card-title">{t.newRun}</h2>
        <form className="admin-filters" onSubmit={queueRun}>
          <label>
            {t.datasets}
            <select className="admin-input" value={form.dataset} onChange={(event) => setForm({ ...form, dataset: event.target.value })}>
              {datasets.map((item) => (
                <option key={item.id}>{item.name}</option>
              ))}
            </select>
          </label>
          <label>
            {t.partition}
            <select className="admin-input" value={form.partition} onChange={(event) => setForm({ ...form, partition: event.target.value })}>
              <option value="development">{t.development}</option>
              <option value="held-out">{t.heldOut}</option>
            </select>
          </label>
          <label>
            {t.snapshot}
            <select className="admin-input" value={form.snapshot} onChange={(event) => setForm({ ...form, snapshot: event.target.value })}>
              {SNAPSHOTS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend>{t.configs}</legend>
            {CONFIGS.map((config) => (
              <label key={config} className="admin-check">
                <input
                  type="checkbox"
                  checked={form.configs.includes(config)}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      configs: event.target.checked ? [...form.configs, config] : form.configs.filter((item) => item !== config),
                    })
                  }
                />
                {config}
              </label>
            ))}
          </fieldset>
          <label className="admin-check">
            <input type="checkbox" checked={form.tuning} onChange={(event) => setForm({ ...form, tuning: event.target.checked })} />
            {t.tuning}
          </label>
          <button type="submit" className="admin-btn">
            {t.startRun}
          </button>
        </form>
        {runError ? <p role="alert">{runError}</p> : null}
      </section>
      <section className="admin-card">
        <h2 className="admin-card-title">{t.runs}</h2>
        <ul className="admin-list">
          {runs.map((run) => (
            <li key={run.id}>
              <span>
                <strong>{run.id}</strong>
                <span className="admin-muted">
                  {run.partition} · {run.configs.join(', ')} · {fill(t.progress, { done: run.done, total: run.total })}
                </span>
              </span>
              <StatusPill
                tone={run.status === 'Completed' ? 'success' : run.status === 'Failed' ? 'critical' : run.status === 'Running' ? 'warning' : 'info'}
              >
                {run.status}
              </StatusPill>
            </li>
          ))}
        </ul>
      </section>
      <section className="admin-card">
        <div className="admin-row">
          <h2 className="admin-card-title">{t.compare}</h2>
          <button type="button" className="admin-btn admin-btn-ghost" onClick={() => exportResults('csv')}>
            {t.exportCsvRun}
          </button>
          <button type="button" className="admin-btn admin-btn-ghost" onClick={() => exportResults('json')}>
            {t.exportJson}
          </button>
        </div>
        <p className="admin-muted">{t.compareNote}</p>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                {Object.keys(COMPARISON[0]).map((key) => (
                  <th key={key}>{key}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map((row) => (
                <tr key={row.config}>
                  {Object.values(row).map((value, index) => (
                    <td key={`${row.config}-${index}`}>{value}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
