import { useEffect, useRef } from 'react'
import { business } from '../config'
import { copy } from '../i18n'
import { IconChat, IconCheck, IconPhone, IconShield, IconUser } from './Icons'

export default function HostPage({ locale, onLocale, onOpenChat }) {
  const t = copy[locale] ?? copy.en
  const rootRef = useRef(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined
    const nodes = [...root.querySelectorAll('.reveal')]
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce || !('IntersectionObserver' in window)) return undefined

    root.classList.add('motion-ready')
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('in')
          io.unobserve(entry.target)
        })
      },
      { threshold: 0.18, rootMargin: '0px 0px -6% 0px' },
    )
    nodes.forEach((node) => io.observe(node))
    return () => io.disconnect()
  }, [locale])

  return (
    <div ref={rootRef} dir={t.dir} lang={locale} className="page-shell min-h-screen text-deep">
      <header className="glass-bar sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-5 py-3.5">
          <a href="#top" className="group flex items-center gap-2 font-display text-sm font-semibold text-navy">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-navy text-[10px] font-semibold tracking-wide text-white transition duration-200 group-hover:scale-105">OR</span>
            {business.name}
          </a>
          <nav className="ms-auto hidden items-center gap-6 text-sm text-ink md:flex">
            <a className="nav-link transition-colors hover:text-navy" href="#packages">{t.navPackages}</a>
            <a className="nav-link transition-colors hover:text-navy" href="#coverage">{t.navCoverage}</a>
            <a className="nav-link transition-colors hover:text-navy" href="#how">{t.navSupport}</a>
          </nav>
          <div className="ms-auto flex items-center gap-2 md:ms-0">
            <LangSwitch locale={locale} onLocale={onLocale} />
            <a
              href={`tel:${business.phoneTel}`}
              className="glass-card lift hidden items-center gap-2 rounded-control px-3 py-2 text-sm font-medium text-navy sm:inline-flex"
            >
              <IconPhone />
              {t.call}
            </a>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-4 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:pb-8 lg:pt-16">
          <div>
            <p className="fade-up inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/60 px-3 py-1 text-xs font-medium text-navy backdrop-blur">
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-success" />
              {t.hoursValue}
            </p>
            <h1 className="fade-up d1 mt-5 font-display text-4xl font-semibold leading-[1.12] text-deep sm:text-5xl">
              {t.heroTitle}
            </h1>
            <p className="fade-up d2 mt-5 max-w-xl text-base leading-7 text-ink">{t.heroBody}</p>
            <div className="fade-up d3 mt-7 flex flex-wrap gap-3">
              <button type="button" className="btn-brand rounded-control px-4 py-2.5 text-sm font-semibold" onClick={onOpenChat}>
                {t.openChat}
              </button>
              <a
                href={`tel:${business.phoneTel}`}
                className="glass-card lift inline-flex items-center rounded-control px-4 py-2.5 text-sm font-semibold text-navy"
              >
                {t.call}
              </a>
            </div>
            <ul className="fade-up d4 mt-7 grid max-w-lg grid-cols-1 gap-2 sm:grid-cols-3">
              <Fact label={t.factOne} body={t.factOneBody} />
              <Fact label={t.factTwo} body={t.factTwoBody} />
              <Fact label={t.factThree} body={t.factThreeBody} />
            </ul>
            <p className="fade-up d5 mt-6 flex max-w-xl items-start gap-2 rounded-card border border-white/80 bg-white/50 px-3 py-2 text-sm leading-6 text-navy backdrop-blur">
              <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-info" />
              <span>
                {t.disclosure}{' '}
                <a className="font-medium underline decoration-teal underline-offset-2 hover:text-teal-deep" href="#privacy">{t.privacy}</a>
              </span>
            </p>
          </div>

          <aside className="preview-motion hidden sm:block" aria-hidden="true">
            <PreviewCard locale={locale} />
          </aside>
        </section>

        <section id="how" className="mx-auto max-w-6xl px-5 py-8">
          <h2 className="reveal font-display text-lg font-semibold text-deep">{t.howTitle}</h2>
          <ol className="mt-5 grid gap-4 md:grid-cols-3">
            <Step delay="d1" index="01" icon={<IconChat className="h-5 w-5" />} title={t.stepAsk} body={t.stepAskBody} />
            <Step delay="d2" index="02" icon={<IconShield />} title={t.stepCheck} body={t.stepCheckBody} />
            <Step delay="d3" index="03" icon={<IconUser />} title={t.stepHuman} body={t.stepHumanBody} />
          </ol>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-5 py-4 md:grid-cols-2">
          <article id="packages" className="topic-card glass-card lift reveal d1 rounded-card p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-deep">01</p>
            <h2 className="mt-3 font-display text-xl font-semibold">{t.packagesTitle}</h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-ink">{t.packagesBody}</p>
          </article>
          <article id="coverage" className="topic-card glass-card lift reveal d2 rounded-card p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-deep">02</p>
            <h2 className="mt-3 font-display text-xl font-semibold">{t.coverageTitle}</h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-ink">{t.coverageBody}</p>
          </article>
        </section>
      </main>

      <footer id="contact" className="mx-auto max-w-6xl px-5 pb-12 pt-6">
        <div className="reveal overflow-hidden rounded-card bg-deep text-white shadow-panel">
          <div className="flex flex-col gap-6 px-6 py-7 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-white/70">{t.supportLine}</p>
              <a className="mt-1 inline-block font-display text-2xl font-semibold text-white transition-colors hover:text-teal" href={`tel:${business.phoneTel}`}>
                {business.phoneDisplay}
              </a>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-white/70">{t.hoursLabel}</p>
              <p className="mt-1 text-sm text-mist">{t.hoursValue}</p>
            </div>
          </div>
          <p id="privacy" className="border-t border-white/10 px-6 py-4 text-xs leading-5 text-mist">
            {t.sampleNote} {t.privacyBody}
          </p>
        </div>
      </footer>
    </div>
  )
}

function Fact({ label, body }) {
  return (
    <li className="glass-card lift rounded-control px-3 py-2.5">
      <p className="font-display text-sm font-semibold text-deep">{label}</p>
      <p className="mt-0.5 text-xs leading-4 text-ink">{body}</p>
    </li>
  )
}

function LangSwitch({ locale, onLocale }) {
  return (
    <div className="flex rounded-control border border-white/80 bg-white/70 p-0.5 text-xs font-semibold shadow-soft backdrop-blur">
      {['en', 'ur'].map((code) => (
        <button
          key={code}
          type="button"
          className={`rounded-[9px] px-2.5 py-1.5 uppercase transition ${locale === code ? 'bg-navy text-white' : 'text-ink hover:bg-mist hover:text-navy'}`}
          onClick={() => onLocale(code)}
          aria-pressed={locale === code}
        >
          {code}
        </button>
      ))}
    </div>
  )
}

function Step({ index, icon, title, body, delay }) {
  return (
    <li className={`step-card glass-card lift reveal group rounded-card p-5 ${delay}`}>
      <div className="flex items-center justify-between">
        <div className="grid h-10 w-10 place-items-center rounded-control bg-white text-teal-deep shadow-soft transition duration-200 group-hover:scale-105 group-hover:bg-navy group-hover:text-white">
          {icon}
        </div>
        <span className="font-display text-sm font-semibold tracking-wide text-navy/40">{index}</span>
      </div>
      <h3 className="mt-4 font-display text-base font-semibold">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-ink">{body}</p>
    </li>
  )
}

function PreviewCard({ locale }) {
  const t = copy[locale] ?? copy.en
  const question = locale === 'ur' ? 'کیا مقررہ تاریخ کے بعد فیس لگتی ہے؟' : 'Is there a late fee if I pay after the due date?'
  const answer = locale === 'ur'
    ? 'جی ہاں۔ 15 تاریخ کے بعد 150 روپے لیٹ فیس شامل ہوتی ہے۔'
    : 'Yes. A late fee of Rs 150 is added to bills paid after the 15th.'

  return (
    <div className="glass-card lift overflow-hidden rounded-card">
      <div className="flex items-center gap-2 bg-deep px-4 py-3 text-white">
        <span className="live-dot h-2.5 w-2.5 rounded-full bg-success" />
        <div>
          <p className="font-display text-sm font-semibold">{t.widgetTitle}</p>
          <p className="text-[11px] text-white/70">{t.widgetStatus}</p>
        </div>
      </div>
      <div className="space-y-3 p-4">
        <div className="msg-in flex justify-end">
          <p className="max-w-[85%] rounded-card rounded-br-md bg-teal-deep px-3 py-2 text-sm leading-6 text-white">{question}</p>
        </div>
        <div className="msg-in late">
          <p className="mb-1 text-[11px] font-medium text-ink">{t.agent}</p>
          <div className="glass-bubble rounded-card rounded-bl-md px-3 py-2 text-sm leading-6 text-deep">
            <p>{answer}</p>
            <p className="mt-2 flex items-center gap-1 text-[11px] text-teal-deep">
              <IconCheck />
              {locale === 'ur' ? 'فیس شیڈول 2026 · دفعہ 3.2' : 'Fee Schedule 2026 · §3.2'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
