export default function DemoConversation({ t, onOpenChat }) {
  return (
    <section className="land-section band-mid ocean-copy reveal demo-section" aria-labelledby="demo-title">
      <div className="demo-shell">
        <div className="demo-copy">
          <p className="land-eyebrow">{t.demoBadge}</p>
          <h2 id="demo-title" className="font-display text-3xl font-medium leading-tight text-deep sm:text-4xl">
            {t.demoTitle}
          </h2>
          <p className="demo-body text-ink">{t.demoBody}</p>
          <p className="demo-cta-hint">{t.demoCtaHint}</p>
          <button type="button" className="land-btn-primary" onClick={onOpenChat}>
            {t.openWebChat}
          </button>
        </div>

        <div className="demo-panel land-surface" role="note" aria-label={t.demoTitle}>
          <div className="demo-thread">
            <div className="demo-row is-user">
              <span className="demo-label">{t.previewYou}</span>
              <p className="demo-bubble is-user">{t.previewCustomerMsg}</p>
            </div>
            <div className="demo-row is-agent">
              <span className="demo-label">{t.previewAgent}</span>
              <p className="demo-bubble is-agent">{t.previewAssistantMsg}</p>
              <div className="demo-source">
                <strong>{t.demoSourceLabel}</strong>
                <span>{t.demoSourceText}</span>
              </div>
            </div>
          </div>
          <p className="demo-panel-note">{t.previewNote}</p>
        </div>
      </div>
    </section>
  )
}
