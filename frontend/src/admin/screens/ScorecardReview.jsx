import { useMemo, useState } from 'react'
import { SCORECARDS, cloneSample, cohenKappa, weightedScore } from '../sampleData'
import { Drawer, PageHeader, sampleLine } from '../ui'
import { localize, percent, useAdminCopy, usePortal } from '../portal'

const GRADES = ['Full', 'Partial', 'Fail', 'NotApplicable']

export default function ScorecardReview() {
  const t = useAdminCopy()
  const { locale } = usePortal()
  const [cards, setCards] = useState(() => cloneSample(SCORECARDS))
  const [active, setActive] = useState(SCORECARDS[0].id)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [evidence, setEvidence] = useState('')
  const gradeLabel = {
    Full: t.full,
    Partial: t.partial,
    Fail: t.fail,
    NotApplicable: t.notApplicable,
  }
  const ordered = [...cards].sort((a, b) => Number(b.doubtful) - Number(a.doubtful))
  const card = cards.find((item) => item.id === active) || ordered[0]
  const score = weightedScore(card.criteria)
  const pairs = useMemo(
    () => cards.flatMap((item) => item.criteria.map((criterion) => ({ ai: criterion.ai, human: criterion.human }))),
    [cards],
  )
  const agreed = pairs.filter((pair) => pair.ai === pair.human).length
  const kappa = cohenKappa(pairs)

  function correct(criterionId, human) {
    if (reason.trim().length < 10) {
      setError(t.reasonShort)
      return
    }
    setCards((rows) =>
      rows.map((item) =>
        item.id !== card.id
          ? item
          : {
              ...item,
              criteria: item.criteria.map((criterion) =>
                criterion.id === criterionId ? { ...criterion, human, reason: reason.trim(), ai: criterion.ai } : criterion,
              ),
            },
      ),
    )
    setReason('')
    setError('')
  }

  return (
    <div className="admin-stack">
      <PageHeader title={t.scoreTitle} />
      <div className="admin-split">
      <section className="admin-card">
        <h1>{t.queue}</h1>
        <ul className="admin-list">
          {ordered.map((item) => (
            <li key={item.id}>
              <button type="button" className={`admin-list-btn ${item.id === card.id ? 'is-on' : ''}`} onClick={() => setActive(item.id)}>
                <span>
                  <strong>{item.conversation}</strong>
                  <span className="admin-muted">{item.doubtful ? t.doubtful : t.scorecard}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p>
          {t.agreement}: {percent(agreed, pairs.length)} · {sampleLine(t, pairs.length)}
        </p>
        <p>
          {t.kappa}: {kappa ?? t.scoreNa}
        </p>
      </section>
      <section className="admin-card">
        <div className="admin-row">
          <h2 className="admin-card-title">{card.conversation}</h2>
          <p>
            {t.scoreLabel}: {score === null ? t.scoreNa : score}
          </p>
        </div>
        <p className="admin-muted">
          {card.scorecard} · {card.model}
        </p>
        <p className="admin-muted">{t.formula}</p>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{t.criterion}</th>
                <th>{t.weight}</th>
                <th>{t.original}</th>
                <th>{t.yourGrade}</th>
                <th>{t.reason}</th>
                <th>{t.evidenceLink}</th>
              </tr>
            </thead>
            <tbody>
              {card.criteria.map((criterion) => (
                <tr key={criterion.id}>
                  <td>{localize(criterion.name, locale)}</td>
                  <td>{criterion.weight}</td>
                  <td>{gradeLabel[criterion.ai]}</td>
                  <td>
                    <select
                      className="admin-input"
                      aria-label={t.yourGrade}
                      value={criterion.human}
                      onChange={(event) => correct(criterion.id, event.target.value)}
                    >
                      {GRADES.map((grade) => (
                        <option key={grade} value={grade}>
                          {gradeLabel[grade]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>{criterion.reason || '—'}</td>
                  <td>
                    <button type="button" className="admin-text-btn" onClick={() => setEvidence(criterion.evidence)}>
                      {t.evidenceLink}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <label>
          {t.reason}
          <textarea className="admin-input" rows="3" value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
        <p className="admin-muted">{t.reasonShort}</p>
        {error ? <p role="alert">{error}</p> : null}
      </section>
      {evidence ? (
        <Drawer title={t.evidence} closeLabel={t.close} onClose={() => setEvidence('')}>
          <p>{evidence}</p>
          <p className="admin-muted">{sampleLine(t, 1)}</p>
        </Drawer>
      ) : null}
      </div>
    </div>
  )
}
