import { motion, useReducedMotion } from 'framer-motion'

const EASE = [0.22, 1, 0.36, 1]
const VIEWPORT = { once: true, amount: 0.35 }

const draw = (reduce, delay) => ({
  initial: reduce ? false : { pathLength: 0, opacity: 0 },
  whileInView: { pathLength: 1, opacity: 1 },
  viewport: VIEWPORT,
  transition: { duration: reduce ? 0 : 1.1, ease: EASE, delay: reduce ? 0 : delay },
})

export default function HowItWorks({ t, onOpenChat }) {
  const reduce = useReducedMotion()
  const steps = [
    { key: 'ask', index: '01', title: t.stepAsk, body: t.stepAskBody, action: t.openWebChat, onClick: onOpenChat, Mark: AskMark },
    { key: 'check', index: '02', title: t.stepCheck, body: t.stepCheckBody, action: t.howSeeParts, href: '#parts', Mark: CheckMark },
    { key: 'human', index: '03', title: t.stepHuman, body: t.stepHumanBody, action: t.howTalk, href: '#support', Mark: HandoffMark },
  ]

  return (
    <section id="how" className="how-section relative py-20">
      <div className="relative mx-auto max-w-5xl text-center">
        <motion.p
          className="how-kicker"
          initial={reduce ? false : { opacity: 0, y: 8 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: reduce ? 0 : 0.45, ease: EASE }}
        >
          <i />
          {t.howEyebrow}
        </motion.p>
        <motion.h2
          className="how-title font-display text-deep"
          initial={reduce ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: reduce ? 0 : 0.6, ease: EASE, delay: reduce ? 0 : 0.08 }}
        >
          {t.howTitle}
        </motion.h2>
        <motion.p
          className="how-lead text-ink"
          initial={reduce ? false : { opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={VIEWPORT}
          transition={{ duration: reduce ? 0 : 0.6, ease: EASE, delay: reduce ? 0 : 0.16 }}
        >
          {t.howLead}
        </motion.p>
      </div>
      <ol className="relative mt-10 grid gap-4 md:grid-cols-3">
        {steps.map((step, index) => (
          <motion.li
            key={step.key}
            className="how-card"
            initial={reduce ? false : { opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT}
            transition={{ duration: reduce ? 0 : 0.7, ease: EASE, delay: reduce ? 0 : 0.12 + index * 0.12 }}
          >
            <p className="how-index">{step.index}</p>
            <h3 className="font-display text-deep">{step.title}</h3>
            <p className="text-ink">{step.body}</p>
            <div className="how-card-foot">
              {step.onClick ? (
                <button type="button" onClick={step.onClick}>
                  {step.action} <span aria-hidden="true">→</span>
                </button>
              ) : (
                <a href={step.href}>
                  {step.action} <span aria-hidden="true">→</span>
                </a>
              )}
              <step.Mark reduce={reduce} delay={0.35 + index * 0.15} />
            </div>
          </motion.li>
        ))}
      </ol>
    </section>
  )
}

function AskMark({ reduce, delay }) {
  return (
    <motion.svg className="how-figure" viewBox="0 0 120 88" fill="none" aria-hidden="true" {...float(reduce)}>
      <motion.rect x="8" y="14" width="72" height="48" rx="12" stroke="currentColor" strokeWidth="1.4" {...draw(reduce, delay)} />
      <motion.path d="M28 62 L24 76 L42 62" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" {...draw(reduce, delay + 0.15)} />
      {[28, 44, 60].map((x, dot) => (
        <motion.circle
          key={x}
          cx={x}
          cy="38"
          r="3"
          fill="currentColor"
          initial={reduce ? false : { opacity: 0, scale: 0.4 }}
          whileInView={{ opacity: [0, 1, 0.45], scale: 1 }}
          viewport={VIEWPORT}
          transition={{ duration: reduce ? 0 : 0.8, delay: reduce ? 0 : delay + 0.35 + dot * 0.12 }}
        />
      ))}
    </motion.svg>
  )
}

function CheckMark({ reduce, delay }) {
  return (
    <motion.svg className="how-figure" viewBox="0 0 120 88" fill="none" aria-hidden="true" {...float(reduce)}>
      <motion.rect x="34" y="10" width="52" height="66" rx="6" stroke="currentColor" strokeWidth="1.4" {...draw(reduce, delay)} />
      <motion.path d="M46 28 H74 M46 40 H74 M46 52 H62" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" {...draw(reduce, delay + 0.2)} />
      <motion.path d="M18 46 L28 56 L48 32" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...draw(reduce, delay + 0.45)} />
    </motion.svg>
  )
}

function HandoffMark({ reduce, delay }) {
  return (
    <motion.svg className="how-figure" viewBox="0 0 120 88" fill="none" aria-hidden="true" {...float(reduce)}>
      <motion.circle cx="42" cy="28" r="10" stroke="currentColor" strokeWidth="1.4" {...draw(reduce, delay)} />
      <motion.path d="M24 70c2-16 12-24 18-24s16 8 18 24" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" {...draw(reduce, delay + 0.15)} />
      <motion.path d="M68 48 H92" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" {...draw(reduce, delay + 0.35)} />
      <motion.circle cx="102" cy="48" r="8" stroke="currentColor" strokeWidth="1.4" {...draw(reduce, delay + 0.5)} />
    </motion.svg>
  )
}

function float(reduce) {
  if (reduce) return {}
  return {
    animate: { y: [0, -5, 0] },
    transition: { duration: 4.8, repeat: Infinity, ease: 'easeInOut' },
  }
}
