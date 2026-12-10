import { useEffect, useRef } from 'react'
import { copy } from '../i18n'
import HowItWorks from './HowItWorks'
import ModuleOrbit from './ModuleOrbit'
import CapabilitiesGrid from './landing/CapabilitiesGrid'
import DemoConversation from './landing/DemoConversation'
import Hero from './landing/Hero'
import LandingNav from './landing/LandingNav'
import SiteFooter from './landing/SiteFooter'
import SupportCta from './landing/SupportCta'
import TrustSection from './landing/TrustSection'

export default function HostPage({ locale, onLocale, onOpenChat, theme, resolved, onTheme }) {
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
      <a href="#main" className="skip-link">
        {t.skipToContent}
      </a>
      <LandingNav
        t={t}
        locale={locale}
        onLocale={onLocale}
        theme={theme}
        resolved={resolved}
        onTheme={onTheme}
      />

      <div className="page-frame">
        <main id="main" tabIndex={-1} className="land-main pb-28 pt-8">
          <div id="top" />
          <Hero t={t} onOpenChat={onOpenChat} />
          <HowItWorks t={t} onOpenChat={onOpenChat} />
          <CapabilitiesGrid t={t} onOpenChat={onOpenChat} />
          <DemoConversation t={t} onOpenChat={onOpenChat} />
          <ModuleOrbit t={t} onOpenChat={onOpenChat} />
          <TrustSection t={t} />
          <SupportCta t={t} onOpenChat={onOpenChat} />
          <SiteFooter t={t} />
        </main>
      </div>
    </div>
  )
}
