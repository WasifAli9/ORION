import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Cable,
  CheckCircle2,
  CircleDashed,
  Headphones,
  Phone,
  PhoneCall,
  PhoneOff,
  Plus,
  Radio,
  ScrollText,
  ShieldAlert,
  XCircle,
} from 'lucide-react'
import { LIVE_CALLS, cloneSample } from '../sampleData'
import { readSession } from '../session'
import { ConfirmDialog, Drawer, IconButton, StatusPill, sampleLine } from '../ui'
import { fill, formatDuration, localize, useAdminCopy, usePortal } from '../portal'

const STEPS = [
  { id: 'stepTrunk', icon: Cable },
  { id: 'stepLivekit', icon: Radio },
  { id: 'stepDispatch', icon: Headphones },
]

const PATH = [
  { key: 'telePathCall', icon: Phone },
  { key: 'telePathSip', icon: Radio },
  { key: 'telePathAgent', icon: Headphones },
]

function CheckIcon({ state }) {
  if (state === 'ok') return <CheckCircle2 size={18} aria-hidden="true" />
  if (state === 'fail') return <XCircle size={18} aria-hidden="true" />
  return <CircleDashed size={18} aria-hidden="true" />
}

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
  const checking = check?.some((step) => step.state === 'wait')
  const activeNumbers = numbers.filter((item) => item.status === 'Active').length
  const problemNumbers = numbers.filter((item) => item.status === 'Error')

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCalls((rows) => rows.map((row) => ({ ...row, seconds: row.seconds + 5 })))
    }, 5000)
    return () => window.clearInterval(timer)
  }, [])

  const loadPct = useMemo(() => Math.min(100, Math.round((calls.length / Math.max(limit, 1)) * 100)), [calls.length, limit])

  function runCheck() {
    const fail = !domain.includes('.')
    setCheck(STEPS.map((step) => ({ id: step.id, state: 'wait' })))
    STEPS.forEach((step, index) => {
      window.setTimeout(() => {
        setCheck((rows) =>
          rows.map((row) => {
            if (row.id !== step.id) return row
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
    <div className="tele-page">
      <header className="admin-card tele-head">
        <div>
          <p className="tele-eyebrow">{t.teleEyebrow}</p>
          <h1>{t.telephonyTitle}</h1>
          <p className="admin-muted">{t.telephonyBody}</p>
        </div>
        <span className="tele-badge">{t.teleSampleBadge}</span>
      </header>

      {problemNumbers.length > 0 ? (
        <div className="tele-alert" role="status">
          <AlertTriangle size={18} aria-hidden="true" />
          <div>
            <strong>{t.trunkAlertTitle}</strong>
            <p>{t.trunkAlert}</p>
          </div>
        </div>
      ) : null}

      <section className="tele-kpis" aria-label={t.teleOverview}>
        <article className="tele-kpi tele-kpi-live">
          <span className="tele-kpi-icon" aria-hidden="true">
            <PhoneCall size={18} />
          </span>
          <div>
            <p className="tele-kpi-label">{t.liveCalls}</p>
            <p className="tele-kpi-value">{calls.length}</p>
            <p className="tele-kpi-detail">{fill(t.teleLiveOf, { n: calls.length, limit })}</p>
          </div>
          <div className="tele-meter" aria-hidden="true">
            <span style={{ width: `${loadPct}%` }} />
          </div>
        </article>
        <article className="tele-kpi">
          <span className="tele-kpi-icon" aria-hidden="true">
            <Radio size={18} />
          </span>
          <div>
            <p className="tele-kpi-label">{t.concurrent}</p>
            <p className="tele-kpi-value">{limit}</p>
            <p className="tele-kpi-detail">{t.concurrentHint}</p>
          </div>
        </article>
        <article className="tele-kpi">
          <span className="tele-kpi-icon" aria-hidden="true">
            <Phone size={18} />
          </span>
          <div>
            <p className="tele-kpi-label">{t.teleActiveNumbers}</p>
            <p className="tele-kpi-value">
              {activeNumbers}/{numbers.length}
            </p>
            <p className="tele-kpi-detail">{sampleLine(t, numbers.length)}</p>
          </div>
        </article>
        <article className="tele-kpi">
          <span className="tele-kpi-icon" aria-hidden="true">
            <ShieldAlert size={18} />
          </span>
          <div>
            <p className="tele-kpi-label">{t.teleEscalation}</p>
            <p className="tele-kpi-value">{t.callback}</p>
            <p className="tele-kpi-detail">{t.teleEscalationBody}</p>
          </div>
        </article>
      </section>

      <section className="admin-card tele-path" aria-labelledby="tele-path-title">
        <div className="tele-section-head">
          <h2 id="tele-path-title" className="admin-card-title">
            {t.telePathTitle}
          </h2>
          <p className="admin-muted">{t.telePathBody}</p>
        </div>
        <ol className="tele-path-steps">
          {PATH.map((step, index) => {
            const Icon = step.icon
            return (
              <li key={step.key} className="tele-path-step">
                <span className="tele-path-index" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="tele-path-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <div>
                  <strong>{t[step.key]}</strong>
                  <p className="admin-muted">{t[`${step.key}Body`]}</p>
                </div>
              </li>
            )
          })}
        </ol>
      </section>

      <div className="tele-split">
        {admin ? (
          <section className="admin-card tele-setup" aria-labelledby="tele-setup-title">
            <div className="tele-section-head">
              <h2 id="tele-setup-title" className="admin-card-title">
                {t.teleSetupTitle}
              </h2>
              <p className="admin-muted">{t.teleSetupBody}</p>
            </div>
            <div className="tele-form">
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
              <IconButton
                icon={Cable}
                label={checking ? t.checking : t.checkConnection}
                tone="primary"
                onClick={runCheck}
                disabled={checking}
              />
            </div>
            {check ? (
              <ol className="tele-check" aria-live="polite">
                {STEPS.map((step) => {
                  const row = check.find((item) => item.id === step.id) || { state: 'wait' }
                  const Icon = step.icon
                  return (
                    <li key={step.id} className={`tele-check-item is-${row.state}`}>
                      <span className="tele-check-mark" aria-hidden="true">
                        <Icon size={16} />
                      </span>
                      <div>
                        <strong>{t[step.id]}</strong>
                        <p className="admin-muted">
                          {row.state === 'ok' ? t.checkOkShort : row.state === 'fail' ? t.checkFail : row.state === 'skip' ? t.teleCheckSkip : t.checking}
                        </p>
                      </div>
                      <span className="tele-check-state" aria-hidden="true">
                        <CheckIcon state={row.state} />
                      </span>
                    </li>
                  )
                })}
              </ol>
            ) : (
              <p className="admin-muted tele-check-empty">{t.teleCheckHint}</p>
            )}
          </section>
        ) : (
          <section className="admin-card tele-setup">
            <h2 className="admin-card-title">{t.concurrent}</h2>
            <p className="tele-kpi-value">
              {calls.length} / {limit}
            </p>
            <p className="admin-muted">{sampleLine(t, calls.length)}</p>
            <p className="admin-muted">{t.teleOperatorNote}</p>
          </section>
        )}

        <section className="admin-card tele-numbers" aria-labelledby="tele-numbers-title">
          <div className="tele-section-head">
            <h2 id="tele-numbers-title" className="admin-card-title">
              {t.numbers}
            </h2>
            <p className="admin-muted">{t.teleNumbersBody}</p>
          </div>
          <ul className="tele-number-list">
            {numbers.map((item) => (
              <li key={item.number} className={`tele-number is-${item.status.toLowerCase()}`}>
                <span className="tele-number-icon" aria-hidden="true">
                  <Phone size={16} />
                </span>
                <div>
                  <strong>
                    <bdi dir="ltr">{item.number}</bdi>
                  </strong>
                  <p className="admin-muted">
                    {t.rule}: {item.rule}
                  </p>
                </div>
                <StatusPill tone={item.status === 'Active' ? 'success' : item.status === 'Error' ? 'critical' : 'warning'}>
                  {item.status === 'Active' ? t.active : item.status === 'Error' ? t.failed : t.inactiveLabel}
                </StatusPill>
              </li>
            ))}
          </ul>
          {admin ? (
            <form className="tele-add" onSubmit={addNumber}>
              <input className="admin-input" name="number" placeholder="042 …" aria-label={t.numbers} />
              <IconButton type="submit" icon={Plus} label={t.teleAddNumber} />
            </form>
          ) : null}
        </section>
      </div>

      <section className="admin-card tele-live" aria-labelledby="tele-live-title">
        <div className="tele-section-head tele-live-head">
          <div>
            <h2 id="tele-live-title" className="admin-card-title">
              {t.liveCalls}
            </h2>
            <p className="admin-muted">{t.teleLiveBody}</p>
          </div>
          <span className="tele-live-count">{fill(t.teleLiveOf, { n: calls.length, limit })}</span>
        </div>
        {calls.length === 0 ? (
          <p className="admin-muted">{t.noCalls}</p>
        ) : (
          <ul className="tele-call-list">
            {calls.map((call) => (
              <li key={call.id} className="tele-call">
                <div className="tele-call-top">
                  <span className={`tele-pulse is-${call.state}`} aria-hidden="true" />
                  <div>
                    <strong>
                      <bdi dir="ltr">{call.caller}</bdi>
                    </strong>
                    <p className="admin-muted">
                      {call.id} · {call.started} · {t[call.intent] || call.intent}
                    </p>
                  </div>
                  <StatusPill tone={call.state === 'speaking' ? 'success' : call.state === 'processing' ? 'warning' : 'info'}>
                    {t[call.state] || call.state}
                  </StatusPill>
                </div>
                <div className="tele-call-meta">
                  <span>
                    {t.duration}: {formatDuration(call.seconds)}
                  </span>
                  <span className="admin-muted">{sampleLine(t, 1)}</span>
                </div>
                <div className="tele-call-actions">
                  <IconButton icon={ScrollText} label={t.transcript} onClick={() => setOpenId(call.id)} />
                  <IconButton icon={PhoneOff} label={t.endCall} tone="danger" onClick={() => setEndId(call.id)} />
                </div>
              </li>
            ))}
          </ul>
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
