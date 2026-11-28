import { business } from '../config'
import { copy } from '../i18n'
import { IconChat, IconPhone, IconShield, IconUser } from './Icons'

export default function HostPage({ locale, onLocale, onOpenChat }) {
  const t = copy[locale] ?? copy.en

  return (
    <div dir={t.dir} lang={locale} className="min-h-screen bg-mist text-deep">
      <header className="border-b border-white/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-5 py-4">
          <a href="#top" className="flex items-center gap-2 font-display text-sm font-semibold text-navy">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-navy text-[10px] font-semibold tracking-wide text-white">OR</span>
            {business.name}
          </a>
          <nav className="ms-auto hidden items-center gap-6 text-sm text-ink md:flex">
            <a className="transition-colors hover:text-teal-deep" href="#packages">{t.navPackages}</a>
            <a className="transition-colors hover:text-teal-deep" href="#coverage">{t.navCoverage}</a>
            <a className="transition-colors hover:text-teal-deep" href="#how">{t.navSupport}</a>
          </nav>
          <div className="ms-auto flex items-center gap-2 md:ms-0">
            <LangSwitch locale={locale} onLocale={onLocale} />
            <a
              href={`tel:${business.phoneTel}`}
              className="hidden items-center gap-2 rounded-control border border-navy/15 px-3 py-2 text-sm font-medium text-navy transition hover:border-teal hover:bg-white sm:inline-flex"
            >
              <IconPhone />
              {t.call}
            </a>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
          <div>
            <h1 className="font-display text-4xl font-semibold leading-tight text-deep sm:text-5xl">
              {t.heroTitle}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-ink">{t.heroBody}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button type="button" className="btn-brand rounded-control px-4 py-2.5 text-sm font-semibold" onClick={onOpenChat}>
                {t.openChat}
              </button>
              <a
                href={`tel:${business.phoneTel}`}
                className="rounded-control border border-navy/15 bg-white/70 px-4 py-2.5 text-sm font-semibold text-navy transition hover:-translate-y-px hover:border-teal"
              >
                {t.call}
              </a>
            </div>
            <p className="mt-6 flex max-w-xl items-start gap-2 rounded-card border border-info/15 bg-info/10 px-3 py-2 text-sm leading-6 text-navy">
              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-info" />
              <span>
                {t.disclosure}{' '}
                <a className="font-medium underline decoration-teal underline-offset-2" href="#privacy">{t.privacy}</a>
              </span>
            </p>
          </div>

          <aside className="glass-panel hidden rounded-card p-4 sm:block" aria-hidden="true">
            <PreviewCard locale={locale} />
          </aside>
        </section>

        <section id="how" className="border-t border-white bg-white/55">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 md:grid-cols-3">
            <h2 className="font-display text-lg font-semibold text-deep md:col-span-3">{t.howTitle}</h2>
            <Step icon={<IconChat className="h-5 w-5" />} title={t.stepAsk} body={t.stepAskBody} />
            <Step icon={<IconShield />} title={t.stepCheck} body={t.stepCheckBody} />
            <Step icon={<IconUser />} title={t.stepHuman} body={t.stepHumanBody} />
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-5 py-10 md:grid-cols-2">
          <article id="packages" className="rounded-card border border-white bg-white/70 p-5 shadow-soft">
            <h2 className="font-display text-base font-semibold">{t.packagesTitle}</h2>
            <p className="mt-2 text-sm leading-6 text-ink">{t.packagesBody}</p>
          </article>
          <article id="coverage" className="rounded-card border border-white bg-white/70 p-5 shadow-soft">
            <h2 className="font-display text-base font-semibold">{t.coverageTitle}</h2>
            <p className="mt-2 text-sm leading-6 text-ink">{t.coverageBody}</p>
          </article>
        </section>
      </main>

      <footer id="contact" className="border-t border-navy/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-wide text-ink">{t.supportLine}</p>
            <a className="font-display text-xl font-semibold text-deep" href={`tel:${business.phoneTel}`}>{business.phoneDisplay}</a>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-ink">{t.hoursLabel}</p>
            <p className="text-sm text-deep">{t.hoursValue}</p>
          </div>
          <p id="privacy" className="max-w-sm text-xs leading-5 text-ink">
            {t.sampleNote} {t.privacyBody}
          </p>
        </div>
      </footer>
    </div>
  )
}

function LangSwitch({ locale, onLocale }) {
  return (
    <div className="flex rounded-control border border-navy/10 bg-white p-0.5 text-xs font-semibold">
      {['en', 'ur'].map((code) => (
        <button
          key={code}
          type="button"
          className={`rounded-[9px] px-2.5 py-1.5 uppercase transition ${locale === code ? 'bg-navy text-white' : 'text-ink hover:text-navy'}`}
          onClick={() => onLocale(code)}
          aria-pressed={locale === code}
        >
          {code}
        </button>
      ))}
    </div>
  )
}

function Step({ icon, title, body }) {
  return (
    <article className="transition duration-200 hover:-translate-y-0.5">
      <div className="text-teal-deep">{icon}</div>
      <h3 className="mt-3 font-display text-base font-semibold">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-ink">{body}</p>
    </article>
  )
}

function PreviewCard({ locale }) {
  const t = copy[locale] ?? copy.en
  const question = locale === 'ur' ? 'کیا مقررہ تاریخ کے بعد فیس لگتی ہے؟' : 'Is there a late fee if I pay after the due date?'
  const answer = locale === 'ur'
    ? 'جی ہاں۔ 15 تاریخ کے بعد 150 روپے لیٹ فیس شامل ہوتی ہے۔'
    : 'Yes. A late fee of Rs 150 is added to bills paid after the 15th.'

  return (
    <div className="rounded-card bg-white/50 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-navy">
        <span className="h-2.5 w-2.5 rounded-full bg-teal" />
        {t.widgetTitle}
      </div>
      <div className="mt-4 flex justify-end">
        <p className="max-w-[80%] rounded-card rounded-br-md bg-teal-deep px-3 py-2 text-sm text-white">{question}</p>
      </div>
      <p className="mt-3 text-xs font-medium text-ink">{t.agent}</p>
      <p className="glass-bubble mt-1 rounded-card rounded-bl-md px-3 py-2 text-sm leading-6 text-deep">{answer}</p>
    </div>
  )
}
