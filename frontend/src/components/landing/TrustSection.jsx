const TRUST_ITEMS = [
  { title: 'trustAi', body: 'trustAiBody' },
  { title: 'trustDocs', body: 'trustDocsBody' },
  { title: 'trustCheck', body: 'trustCheckBody' },
  { title: 'trustAbstain', body: 'trustAbstainBody' },
  { title: 'trustPii', body: 'trustPiiBody' },
  { title: 'trustTrain', body: 'trustTrainBody' },
]

export default function TrustSection({ t }) {
  return (
    <section id="trust" className="land-section band-deep ocean-copy reveal trust-section" aria-labelledby="trust-title">
      <div className="trust-head mx-auto max-w-4xl text-center">
        <h2 id="trust-title" className="font-display text-3xl font-medium leading-tight text-deep sm:text-4xl">
          {t.trustTitle}
        </h2>
        <p className="mx-auto mt-4 max-w-[58ch] text-sm leading-6 text-ink">{t.trustBody}</p>
      </div>
      <ul className="trust-grid mx-auto mt-10 grid max-w-5xl gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TRUST_ITEMS.map((item) => (
          <li key={item.title} className="land-card trust-card">
            <h3 className="font-display text-base font-semibold text-deep">{t[item.title]}</h3>
            <p className="mt-1 text-sm leading-6 text-ink">{t[item.body]}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
