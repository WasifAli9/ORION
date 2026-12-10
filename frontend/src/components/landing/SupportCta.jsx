import { business } from '../../config'

export default function SupportCta({ t, onOpenChat }) {
  return (
    <section id="support" className="land-section band-deep ocean-copy reveal support-cta" aria-labelledby="support-title">
      <div className="support-cta-panel land-surface">
        <div className="support-cta-copy">
          <h2 id="support-title" className="font-display text-3xl font-medium leading-tight text-deep sm:text-5xl">
            {t.humanTitle}
          </h2>
          <p className="support-cta-body text-ink">{t.humanBody}</p>
          <p className="support-cta-hours">{t.hoursValue}</p>
        </div>
        <div className="support-cta-final">
          <h3 className="font-display text-2xl font-medium leading-tight text-deep sm:text-3xl">{t.finalTitle}</h3>
          <p className="text-ink">{t.finalBody}</p>
          <div className="support-cta-actions">
            <button type="button" className="land-btn-primary" onClick={onOpenChat}>
              {t.openWebChat}
            </button>
            <a href={`tel:${business.phoneTel}`} className="land-btn-secondary">
              {t.callOrion}
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
