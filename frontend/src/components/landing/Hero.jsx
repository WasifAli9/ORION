import { business } from '../../config'
import HeroChatPreview from './HeroChatPreview'
import TrustStrip from './TrustStrip'

export default function Hero({ t, onOpenChat }) {
  return (
    <section className="land-section band-sea hero-first ocean-copy hero-stage" aria-labelledby="hero-title">
      <div className="hero-grid">
        <div className="hero-copy">
          <p className="land-eyebrow fade-up">{t.heroBadge}</p>
          <h1 id="hero-title" className="hero-title fade-up d1 font-display text-deep">
            <span className="block">{t.heroTitleLead}</span>
            <span className="hero-accent mt-2 block">{t.heroTitleAccent}</span>
          </h1>
          <p className="hero-support fade-up d1">{t.heroSupport}</p>
          <p className="hero-body fade-up d2 text-ink">{t.heroBody}</p>
          <div className="hero-actions fade-up d2">
            <button type="button" className="land-btn-primary" data-testid="open-web-chat" onClick={onOpenChat}>
              {t.openWebChat}
            </button>
            <a href={`tel:${business.phoneTel}`} className="land-btn-secondary">
              {t.callOrion}
            </a>
          </div>
          <p className="hero-disclosure fade-up d3">
            <span className="hero-disclosure-dot" aria-hidden="true" />
            <span>
              {t.disclosure}{' '}
              <a className="hero-disclosure-link" href="#trust">
                {t.privacy}
              </a>
            </span>
          </p>
          <TrustStrip t={t} />
        </div>
        <HeroChatPreview t={t} />
      </div>
    </section>
  )
}
