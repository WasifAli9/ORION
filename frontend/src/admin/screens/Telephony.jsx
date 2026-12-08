import { useEffect, useState } from 'react'
import { LIVE_CALLS, cloneSample } from '../sampleData'
import { readSession } from '../session'
import { ConfirmDialog, Drawer, StatusPill, sampleLine } from '../ui'
import { formatDuration, localize, useAdminCopy, usePortal } from '../portal'

const STEPS = ['stepTrunk', 'stepLivekit', 'stepDispatch']

export default function Telephony() {
  const t = useAdminCopy()
  const { locale } = usePortal()
  const admin = readSession()?.role === 'administrator'
  const [provider, setProvider] = useState('Sample trunk')
  const [domain, setDomain] = useState('sip.sample.orion')
  const [secret, setSecret] = useState('')
  const [source, setSource] = useState('sip')
  const [limit, setLimit] = useState(5)
  const [numbers, setNumbers] = useState([
    { number: '042 111 000 777', status: 'Active', rule: 'Voice agent' },
    { number: '042 111 000 778', status: 'Error', rule: 'Voice agent' },
  ])
  const [calls, setCalls] = useState(() => cloneSample(LIVE_CALLS))
  const [check, setCheck] = useState(null)
  const [openId, setOpenId] = useState('')
  const [endId, setEndId] = useState('')
  const openCall = calls.find((call) => call.id === openId)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCalls((rows) => rows.map((row) => ({ ...row, seconds: row.seconds + 5 })))
    }, 5000)
    return () => window.clearInterval(timer)
  }, [])

  function runCheck() {
    const fail = !domain.includes('.')
    setCheck(STEPS.map((id) => ({ id, state: 'wait' })))
    STEPS.forEach((id, index) => {
      window.setTimeout(() => {
        setCheck((rows) =>
          rows.map((row) => {
            if (row.id !== id) return row
            if (fail && index === 0) return { ...row, state: 'fail' }
            if (fail && index > 0) return { ...row, state: 'skip' }
            return { ...row, state: 'ok' }
          }),
        )
      }, 400 * (index + 1))
    })
  }

  function addNumber(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const number = String(data.get('number') || '').trim()
    if (!number) return
    setNumbers((rows) => [...rows, { number, status: 'Inactive', rule: 'Voice agent' }])
    event.currentTarget.reset()
  }

  return (
    <div className="admin-grid">
      <header className="admin-card admin-span">
        <h1>{t.telephonyTitle}</h1>
        <p className="admin-muted">{t.telephonyBody}</p>
        <p className="trunk-alert" role="status">
          {t.trunkAlert}
        </p>
      </header>
      {admin ? (
        <section className="admin-card admin-wide">
          <h2 className="admin-card-title">{t.provider}</h2>
          <label>
            {t.provider}
            <input className="admin-input" value={provider} onChange={(event) => setProvider(event.target.value)} />
          </label>
          <label>
            {t.domain}
            <input className="admin-input" value={domain} onChange={(event) => setDomain(event.target.value)} />
          </label>
          <label>
            {t.credentials}
            <input
              className="admin-input"
              type="password"
              autoComplete="off"
              value={secret}
              onChange={(event) => setSecret(event.target.value)}
            />
          </label>
          <p className="admin-muted">{t.credentialsHint}</p>
          <label>
            {t.source}
            <select className="admin-input" value={source} onChange={(event) => setSource(event.target.value)}>
              <option value="sip">{t.sourceSip}</option>
              <option value="gsm">{t.sourceGsm}</option>
            </select>
          </label>
          <label>
            {t.concurrent}
            <input
              className="admin-input"
              type="number"
              min="1"
              max="8"
              value={limit}
              onChange={(event) => setLimit(Number(event.target.value))}
            />
          </label>
          <p className="admin-muted">{t.concurrentHint}</p>
          <button type="button" className="admin-btn" onClick={runCheck} disabled={check?.some((step) => step.state === 'wait')}>
            {check?.some((step) => step.state === 'wait') ? t.checking : t.checkConnection}
          </button>
          {check ? (
            <ul className="admin-list">
              {check.map((step) => (
                <li key={step.id}>
                  <span>{t[step.id]}</span>
                  <StatusPill tone={step.state === 'ok' ? 'success' : step.state === 'fail' ? 'critical' : 'warning'}>
                    {step.state === 'ok' ? t.checkOk : step.state === 'fail' ? t.checkFail : t.checking}
                  </StatusPill>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : (
        <section className="admin-card admin-wide">
          <h2 className="admin-card-title">{t.concurrent}</h2>
          <p className="admin-metric-value">
            {calls.length} / {limit}
          </p>
          <p className="admin-muted">{sampleLine(t, calls.length)}</p>
        </section>
      )}
      <section className="admin-card admin-wide">
        <h2 className="admin-card-title">{t.numbers}</h2>
        <ul className="admin-list">
          {numbers.map((item) => (
            <li key={item.number}>
              <span>
                <strong><bdi dir="ltr">{item.number}</bdi></strong>
                <span className="admin-muted">
                  {t.rule}: {item.rule}
                </span>
              </span>
              <StatusPill tone={item.status === 'Active' ? 'success' : item.status === 'Error' ? 'critical' : 'warning'}>
                {item.status === 'Active' ? t.active : item.status === 'Error' ? t.failed : t.inactiveLabel}
              </StatusPill>
            </li>
          ))}
        </ul>
        {admin ? (
          <form className="admin-row" onSubmit={addNumber}>
            <input className="admin-input" name="number" placeholder="042 …" aria-label={t.numbers} />
            <button type="submit" className="admin-btn admin-btn-ghost">
              {t.save}
            </button>
          </form>
        ) : null}
        {admin ? (
          <p className="admin-muted">
            {t.concurrent}: {calls.length} / {limit} · {sampleLine(t, calls.length)}
          </p>
        ) : null}
      </section>
      <section className="admin-card admin-span">
        <h2 className="admin-card-title">{t.liveCalls}</h2>
        {calls.length === 0 ? (
          <p className="admin-muted">{t.noCalls}</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{t.caller}</th>
                  <th>{t.time}</th>
                  <th>{t.duration}</th>
                  <th>{t.status}</th>
                  <th>{t.intent}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {calls.map((call) => (
                  <tr key={call.id}>
                    <td><bdi dir="ltr">{call.caller}</bdi></td>
                    <td>{call.started}</td>
                    <td>{formatDuration(call.seconds)}</td>
                    <td>{t[call.state]}</td>
                    <td>{t[call.intent]}</td>
                    <td className="admin-row">
                      <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setOpenId(call.id)}>
                        {t.transcript}
                      </button>
                      <button type="button" className="admin-btn admin-btn-danger" onClick={() => setEndId(call.id)}>
                        {t.endCall}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {openCall ? (
        <Drawer title={t.transcript} closeLabel={t.close} onClose={() => setOpenId('')}>
          <p className="admin-muted">{sampleLine(t, openCall.turns.length)}</p>
          <ul className="admin-thread">
            {openCall.turns.map((turn, index) => (
              <li key={`${turn.who}-${index}`}>
                <strong>{turn.who === 'caller' ? t.caller : t.agent}</strong>
                <p>{localize(turn.text, locale)}</p>
              </li>
            ))}
          </ul>
        </Drawer>
      ) : null}
      {endId ? (
        <ConfirmDialog
          title={t.endCallTitle}
          body={t.endCallBody}
          confirmLabel={t.endCall}
          cancelLabel={t.cancel}
          danger
          onClose={() => setEndId('')}
          onConfirm={() => {
            setCalls((rows) => rows.filter((row) => row.id !== endId))
            if (openId === endId) setOpenId('')
            setEndId('')
          }}
        />
      ) : null}
    </div>
  )
}
