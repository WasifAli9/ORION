import { Link } from 'react-router-dom'
import { business } from '../../config'
import { SECTION_LINKS } from './sectionLinks'

export default function SiteFooter({ t }) {
  return (
    <footer id="contact" className="land-section band-deep site-footer reveal">
      <div className="site-footer-grid">
        <div className="site-footer-brand">
          <span className="logo-plate">
            <img src="/logo.webp" alt={business.name} className="logo-plate-mark" />
          </span>
        </div>
        <div>
          <p className="site-footer-label">{t.supportLine}</p>
          <a className="site-footer-phone" href={`tel:${business.phoneTel}`}>
            <bdi dir="ltr">{business.phoneDisplay}</bdi>
          </a>
          <p className="site-footer-meta">{t.hoursValue}</p>
        </div>
        <nav aria-label={t.navLabel} className="site-footer-nav">
          {SECTION_LINKS.map((link) => (
            <a key={link.href} href={link.href}>
              {t[link.key]}
            </a>
          ))}
          <a href="#trust">{t.privacy}</a>
        </nav>
        <div>
          <Link to="/login" className="site-footer-admin">
            {t.navAdmin}
          </Link>
          <p className="site-footer-note">{t.sampleNote}</p>
        </div>
      </div>
      <p className="site-footer-copy">{t.copyright}</p>
    </footer>
  )
}
