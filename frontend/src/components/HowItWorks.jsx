import { motion, useReducedMotion } from 'framer-motion'
import { IconChat, IconShield, IconUser } from './Icons'

const EASE = [0.22, 1, 0.36, 1]
const VIEWPORT = { once: true, amount: 0.3 }

const STARS = [
  { top: '12%', left: '8%', delay: '0s', duration: '4.2s' },
  { top: '22%', left: '78%', delay: '1.4s', duration: '5.4s' },
  { top: '70%', left: '18%', delay: '0.6s', duration: '4.8s' },
  { top: '78%', left: '88%', delay: '2.1s', duration: '5.8s' },
  { top: '40%', left: '46%', delay: '1.1s', duration: '4.5s' },
  { top: '58%', left: '64%', delay: '2.8s', duration: '6s' },
]

export default function HowItWorks({ t, locale }) {
  const reduce = useReducedMotion()
  const rtl = locale === 'ur'
  const steps = [
    { index: '01', kind: 'chat', icon: <IconChat className="h-5 w-5" />, title: t.stepAsk, body: t.stepAskBody },
    { index: '02', kind: 'shield', icon: <IconShield className="h-5 w-5" />, title: t.stepCheck, body: t.stepCheckBody },
    { index: '03', kind: 'person', icon: <IconUser className="h-5 w-5" />, title: t.stepHuman, body: t.stepHumanBody },
  ]

  return (
    <section id="how" className="how-section relative py-16">
      <div className="how-bg" aria-hidden="true">
        {STARS.map((star) => (
          <span
            key={`${star.top}-${star.left}`}
            className="how-star"
            style={{ top: star.top, left: star.left, '--delay': star.delay, '--dur': star.duration }}
          />
        ))}
      </div>
      <div className="relative">
        <motion.h2
          className="text-center font-display text-3xl font-medium text-deep"
          initial={reduce ? false : { opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={VIEWPORT}
          transition={{ duration: reduce ? 0 : 0.55, ease: EASE }}
        >
          {t.howTitle}
        </motion.h2>
        <div className="relative mt-5">
          <div className={`how-rail ${rtl ? 'is-rtl' : ''}`} aria-hidden="true">
            <motion.span
              className="how-rail-line"
              initial={reduce ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={VIEWPORT}
              transition={{ duration: reduce ? 0 : 0.9, ease: EASE, delay: reduce ? 0 : 1.05 }}
              style={{ originX: rtl ? 1 : 0 }}
            />
            <motion.span
              className="how-rail-dot"
              initial={reduce ? false : { x: 0, opacity: 0 }}
              whileInView={{ x: rtl ? 'calc(-100cqi + 8px)' : 'calc(100cqi - 8px)', opacity: [0, 1, 1, 0] }}
              viewport={VIEWPORT}
              transition={{ duration: reduce ? 0 : 0.9, ease: EASE, delay: reduce ? 0 : 1.05, times: [0, 0.08, 0.82, 1] }}
            />
          </div>
          <ol className="grid gap-4 md:grid-cols-3">
            {steps.map((step, index) => (
              <motion.li
                key={step.index}
                className="step-card glass-card group relative h-full rounded-xl p-5"
                initial={reduce ? false : { opacity: 0, y: 24, filter: 'blur(6px)' }}
                whileInView={{
                  opacity: 1,
                  y: 0,
                  filter: 'blur(0px)',
                  transition: { duration: reduce ? 0 : 0.8, ease: EASE, delay: reduce ? 0 : 0.28 + index * 0.12 },
                }}
                whileHover={reduce ? undefined : { y: -6, transition: { duration: 0.3, ease: 'easeOut' } }}
                viewport={VIEWPORT}
                transition={{ duration: 0.3, ease: 'easeOut' }}
              >
                <span className="how-sheen-clip" aria-hidden="true">
                  <span className="how-sheen" />
                </span>
                <div className="flex items-center justify-between">
                  <div className="how-icon relative grid h-10 w-10 place-items-center">
                    {step.kind === 'person' ? <span className="how-pulse" aria-hidden="true" /> : null}
                    <div className="how-icon-face grid h-10 w-10 place-items-center overflow-hidden rounded-lg bg-surface text-brass-ink shadow-soft transition duration-200 group-hover:bg-navy group-hover:text-white dark:bg-white/10">
                      {step.icon}
                      {step.kind === 'person' ? null : <StepIcon kind={step.kind} delay={0.45 + index * 0.12} reduce={reduce} />}
                    </div>
                  </div>
                  <span className="relative font-display text-sm font-semibold tracking-wide">
                    <span className="text-navy/40">{step.index}</span>
                    <motion.span
                      className="how-num-gold absolute inset-0 text-brass"
                      aria-hidden="true"
                      initial={reduce ? false : { opacity: 0 }}
                      whileInView={{ opacity: 1 }}
                      viewport={VIEWPORT}
                      transition={{ duration: reduce ? 0 : 0.35, ease: EASE, delay: reduce ? 0 : 1.05 + index * 0.28 }}
                    >
                      {step.index}
                    </motion.span>
                  </span>
                </div>
                <h3 className="mt-4 font-display text-base font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-ink">{step.body}</p>
              </motion.li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

function StepIcon({ kind, delay, reduce }) {
  if (kind === 'chat') {
    return (
      <span className="how-type" aria-hidden="true">
        {[0, 1, 2].map((dot) => (
          <motion.i
            key={dot}
            initial={reduce ? false : { opacity: 0, y: 2 }}
            whileInView={reduce ? undefined : { opacity: [0, 1, 0], y: [2, 0, 0] }}
            viewport={VIEWPORT}
            transition={{ duration: reduce ? 0 : 0.7, ease: EASE, delay: reduce ? 0 : delay + dot * 0.12 }}
          />
        ))}
      </span>
    )
  }
  if (kind === 'shield') {
    return (
      <>
        <motion.span
          className="how-shimmer"
          aria-hidden="true"
          initial={reduce ? false : { x: '-130%', opacity: 0 }}
          whileInView={reduce ? undefined : { x: '130%', opacity: [0, 0.9, 0] }}
          viewport={VIEWPORT}
          transition={{ duration: reduce ? 0 : 0.65, ease: EASE, delay: reduce ? 0 : delay }}
        />
        <motion.svg className="how-check" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <motion.path
            d="M3.5 8.2 6.4 11 12.5 4.8"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reduce ? false : { pathLength: 0, opacity: 0 }}
            whileInView={{ pathLength: 1, opacity: 1 }}
            viewport={VIEWPORT}
            transition={{ duration: reduce ? 0 : 0.45, ease: EASE, delay: reduce ? 0 : delay + 0.5 }}
          />
        </motion.svg>
      </>
    )
  }
  return null
}
