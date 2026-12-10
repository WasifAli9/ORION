import { Clock3, FileText, Languages, UserRound } from 'lucide-react'

const ITEMS = [
  { key: 'factAi', icon: Clock3 },
  { key: 'factLang', icon: Languages },
  { key: 'factDocs', icon: FileText },
  { key: 'factHuman', icon: UserRound },
]

export default function TrustStrip({ t }) {
  return (
    <ul className="trust-strip fade-up d3" aria-label={t.tagline}>
      {ITEMS.map(({ key, icon: Icon }) => (
        <li key={key} className="trust-strip-item">
          <span className="trust-strip-icon" aria-hidden="true">
            <Icon size={16} strokeWidth={1.75} />
          </span>
          <span>{t[key]}</span>
        </li>
      ))}
    </ul>
  )
}
