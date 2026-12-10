import {
  Building2,
  CreditCard,
  MessageSquare,
  Phone,
  Receipt,
  Send,
  Smartphone,
  WalletCards,
} from 'lucide-react'
import { business } from '../../config'

const TOPICS = [
  { key: 'accounts', icon: WalletCards },
  { key: 'cards', icon: CreditCard },
  { key: 'fees', icon: Receipt },
  { key: 'branches', icon: Building2 },
  { key: 'digital', icon: Smartphone },
  { key: 'remit', icon: Send },
]

export default function CapabilitiesGrid({ t, onOpenChat }) {
  return (
    <div className="capabilities-band">
      <p className="capabilities-eyebrow">{t.capabilitiesEyebrow}</p>

      <section id="topics" className="land-section band-mid ocean-copy reveal cap-block" aria-labelledby="topics-title">
        <div className="cap-head mx-auto max-w-5xl text-center">
          <h2 id="topics-title" className="font-display text-3xl font-medium leading-tight text-deep sm:text-4xl">
            {t.topicsTitle}
          </h2>
          <p className="mx-auto mt-4 max-w-[58ch] text-sm leading-6 text-ink">{t.topicsBody}</p>
        </div>
        <ul className="cap-topics mx-auto mt-10 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOPICS.map((topic) => {
            const Icon = topic.icon
            return (
              <li key={topic.key}>
                <button
                  type="button"
                  className="land-card topic-card cap-topic"
                  onClick={onOpenChat}
                  aria-label={`${t[`topic_${topic.key}`]} — ${t.openWebChat}`}
                >
                  <span className="topic-icon" aria-hidden="true">
                    <Icon size={20} strokeWidth={1.75} />
                  </span>
                  <span className="font-display text-base font-semibold text-deep">{t[`topic_${topic.key}`]}</span>
                  <span className="text-sm leading-6 text-ink">{t[`topic_${topic.key}Body`]}</span>
                  <span className="cap-topic-cta">{t.topicsPrompt}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <section id="channels" className="land-section band-deep ocean-copy reveal cap-block" aria-labelledby="channels-title">
        <div className="cap-head mx-auto max-w-5xl text-center">
          <h2 id="channels-title" className="font-display text-3xl font-medium leading-tight text-deep sm:text-4xl">
            {t.channelsTitle}
          </h2>
          <p className="mx-auto mt-4 max-w-[58ch] text-sm leading-6 text-ink">{t.channelsBody}</p>
        </div>
        <div className="cap-channels mx-auto mt-10 grid max-w-5xl gap-4 md:grid-cols-2">
          <article className="land-card channel-card cap-channel">
            <span className="topic-icon" aria-hidden="true">
              <MessageSquare size={20} strokeWidth={1.75} />
            </span>
            <h3 className="font-display text-xl font-semibold text-deep">{t.channelWeb}</h3>
            <p className="text-sm leading-6 text-ink">{t.channelWebBody}</p>
            <button type="button" className="land-btn-primary" onClick={onOpenChat}>
              {t.openWebChat}
            </button>
          </article>
          <article className="land-card channel-card cap-channel">
            <span className="topic-icon" aria-hidden="true">
              <Phone size={20} strokeWidth={1.75} />
            </span>
            <h3 className="font-display text-xl font-semibold text-deep">{t.channelPhone}</h3>
            <p className="text-sm leading-6 text-ink">{t.channelPhoneBody}</p>
            <a href={`tel:${business.phoneTel}`} className="land-btn-secondary">
              <bdi dir="ltr">{business.phoneDisplay}</bdi>
            </a>
          </article>
        </div>
      </section>
    </div>
  )
}
