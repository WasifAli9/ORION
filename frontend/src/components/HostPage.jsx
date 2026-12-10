import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  Building2,
  CreditCard,
  Headset,
  MessageSquare,
  Phone,
  Receipt,
  Send,
  Shield,
  Smartphone,
  WalletCards,
} from 'lucide-react'
import { business } from '../config'
import { copy } from '../i18n'
import { IconClose, IconMenu, IconPhone } from './Icons'
import HowItWorks from './HowItWorks'
import ModuleOrbit from './ModuleOrbit'
import ThemeButton from './ThemeButton'

const SECTION_LINKS = [
  { href: '#how', key: 'navHow', icon: BookOpen },
  { href: '#topics', key: 'navTopics', icon: WalletCards },
  { href: '#trust', key: 'navTrust', icon: Shield },
  { href: '#channels', key: 'navChannels', icon: MessageSquare },
  { href: '#support', key: 'navSupport', icon: Headset },
]

const TOPICS = [
  { key: 'accounts', icon: WalletCards },
  { key: 'cards', icon: CreditCard },
  { key: 'fees', icon: Receipt },
  { key: 'branches', icon: Building2 },
  { key: 'digital', icon: Smartphone },
  { key: 'remit', icon: Send },
]

export default function HostPage({ locale, onLocale, onOpenChat, theme, resolved, onTheme }) {
  const t = copy[locale] ?? copy.en
  const rootRef = useRef(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const titleBreak = locale === 'ur' ? '، ' : ', '
  const [heroLead, ...heroRest] = t.heroTitle.split(titleBreak)
  const heroAccent = heroRest.join(titleBreak)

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

  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const closeMenu = () => setMenuOpen(false)

  return (
    <div ref={rootRef} dir={t.dir} lang={locale} className="page-shell min-h-screen text-deep">
      <HeroSea />
      <SceneSky />
      <header className="nav-pill glass-pill relative w-full">
        <div className="page-frame flex items-center gap-3 py-2">
          <a href="#top" className="group flex min-w-0 items-center">
            <img src="/logo.webp" alt={business.name} className="brand-logo" />
          </a>

          <nav className="hidden items-center gap-1 lg:flex" aria-label={t.navLabel}>
            {SECTION_LINKS.map((link) => {
              const Icon = link.icon
              return (
                <a key={link.href} href={link.href} className="nav-link">
                  <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                  {t[link.key]}
                </a>
              )
            })}
          </nav>

          <div className="ms-auto flex shrink-0 items-center gap-2">
            <LangSwitch locale={locale} onLocale={onLocale} />
            <ThemeButton mode={theme} resolved={resolved} onTheme={onTheme} t={t} />
            <a href={`tel:${business.phoneTel}`} className="icon-btn" aria-label={t.call}>
              <IconPhone />
            </a>
            <Link to="/login" className="nav-admin max-sm:!hidden">
              {t.navAdmin}
            </Link>
            <button
              type="button"
              className="icon-btn lg:hidden"
              aria-expanded={menuOpen}
              aria-controls="site-menu"
              aria-label={menuOpen ? t.closeMenu : t.menu}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <IconClose /> : <IconMenu />}
            </button>
          </div>
        </div>

        <div id="site-menu" hidden={!menuOpen} className="absolute inset-x-0 top-full z-20 lg:hidden">
          <div className="page-frame pb-3">
            <nav className="glass-card rounded-xl p-2" aria-label={t.navLabel}>
              {SECTION_LINKS.map((link) => (
                <a key={link.href} href={link.href} className="nav-link" onClick={closeMenu}>
                  <link.icon size={16} strokeWidth={1.75} aria-hidden="true" />
                  {t[link.key]}
                </a>
              ))}
              <Link to="/login" className="nav-admin mt-1 w-full" onClick={closeMenu}>
                {t.navAdmin}
              </Link>
            </nav>
          </div>
        </div>
      </header>

      <div className="page-frame">
        <main id="top" className="pb-24 pt-8">
          <section className="land-section band-sea hero-first ocean-copy mx-auto max-w-4xl text-center">
            <h1 className="hero-title fade-up font-display text-deep">
              <span className="block">{heroLead}{heroAccent ? (locale === 'ur' ? '،' : ',') : ''}</span>
              {heroAccent ? <span className="hero-accent mt-2 block">{heroAccent}</span> : null}
            </h1>
            <p className="fade-up d1 mx-auto mt-5 max-w-[58ch] text-base leading-7 text-ink">{t.heroBody}</p>
            <div className="fade-up d2 mt-7 flex flex-wrap items-center justify-center gap-3">
              <button type="button" className="btn-brand btn-on-ocean rounded-full px-6 py-3 text-sm font-semibold" onClick={onOpenChat}>
                {t.openWebChat}
              </button>
              <a href={`tel:${business.phoneTel}`} className="btn-ocean-ghost inline-flex items-center rounded-full px-6 py-3 text-sm font-semibold">
                {t.callOrion}
              </a>
            </div>
            <p className="fade-up d3 mx-auto mt-5 flex max-w-[62ch] items-start justify-center gap-2 text-sm leading-6 text-navy">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-info" />
              <span>
                {t.disclosure}{' '}
                <a className="font-medium underline decoration-brass underline-offset-2 hover:text-alabaster" href="#trust">
                  {t.privacy}
                </a>
              </span>
            </p>
            <ul className="fade-up d4 mt-6 flex flex-wrap justify-center gap-2 sm:grid sm:grid-cols-3 sm:gap-3">
              <Fact>{t.factAi}</Fact>
              <Fact>{t.factLang}</Fact>
              <Fact>{t.factHuman}</Fact>
            </ul>
          </section>

          <HowItWorks t={t} onOpenChat={onOpenChat} />

          <section id="topics" className="land-section band-mid ocean-copy reveal" aria-labelledby="topics-title">
            <div className="mx-auto max-w-5xl text-center">
              <h2 id="topics-title" className="font-display text-3xl font-medium leading-tight text-deep sm:text-4xl">
                {t.topicsTitle}
              </h2>
              <p className="mx-auto mt-4 max-w-[58ch] text-sm leading-6 text-ink">{t.topicsBody}</p>
            </div>
            <ul className="mx-auto mt-10 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {TOPICS.map((topic) => {
                const Icon = topic.icon
                return (
                  <li key={topic.key}>
                    <button type="button" className="land-card topic-card" onClick={onOpenChat}>
                      <span className="topic-icon" aria-hidden="true">
                        <Icon size={20} strokeWidth={1.75} />
                      </span>
                      <span className="font-display text-base font-semibold text-deep">{t[`topic_${topic.key}`]}</span>
                      <span className="text-sm leading-6 text-ink">{t[`topic_${topic.key}Body`]}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>

          <ModuleOrbit t={t} onOpenChat={onOpenChat} />

          <section id="trust" className="land-section band-deep ocean-copy reveal" aria-labelledby="trust-title">
            <div className="mx-auto max-w-4xl text-center">
              <h2 id="trust-title" className="font-display text-3xl font-medium leading-tight text-deep sm:text-4xl">
                {t.trustTitle}
              </h2>
              <p className="mx-auto mt-4 max-w-[58ch] text-sm leading-6 text-ink">{t.trustBody}</p>
            </div>
            <ul className="mx-auto mt-10 grid max-w-4xl gap-3 sm:grid-cols-2">
              <TrustItem title={t.trustAi} body={t.trustAiBody} />
              <TrustItem title={t.trustDocs} body={t.trustDocsBody} />
              <TrustItem title={t.trustCheck} body={t.trustCheckBody} />
              <TrustItem title={t.trustAbstain} body={t.trustAbstainBody} />
              <TrustItem title={t.trustPii} body={t.trustPiiBody} />
              <TrustItem title={t.trustTrain} body={t.trustTrainBody} />
            </ul>
            <p className="mx-auto mt-8 max-w-[58ch] text-center text-xs leading-5 text-ink">{t.sampleNote}</p>
          </section>

          <section id="channels" className="land-section band-deep ocean-copy reveal" aria-labelledby="channels-title">
            <div className="mx-auto max-w-4xl text-center">
              <h2 id="channels-title" className="font-display text-3xl font-medium leading-tight text-deep sm:text-4xl">
                {t.channelsTitle}
              </h2>
              <p className="mx-auto mt-4 max-w-[58ch] text-sm leading-6 text-ink">{t.channelsBody}</p>
            </div>
            <div className="mx-auto mt-10 grid max-w-4xl gap-4 md:grid-cols-2">
              <article className="land-card channel-card">
                <span className="topic-icon" aria-hidden="true">
                  <MessageSquare size={20} strokeWidth={1.75} />
                </span>
                <h3 className="font-display text-xl font-semibold text-deep">{t.channelWeb}</h3>
                <p className="text-sm leading-6 text-ink">{t.channelWebBody}</p>
                <button type="button" className="btn-brand rounded-full px-5 py-2.5 text-sm font-semibold" onClick={onOpenChat}>
                  {t.openWebChat}
                </button>
              </article>
              <article className="land-card channel-card">
                <span className="topic-icon" aria-hidden="true">
                  <Phone size={20} strokeWidth={1.75} />
                </span>
                <h3 className="font-display text-xl font-semibold text-deep">{t.channelPhone}</h3>
                <p className="text-sm leading-6 text-ink">{t.channelPhoneBody}</p>
                <a href={`tel:${business.phoneTel}`} className="btn-ocean-ghost inline-flex items-center rounded-full px-5 py-2.5 text-sm font-semibold">
                  <bdi dir="ltr">{business.phoneDisplay}</bdi>
                </a>
              </article>
            </div>
          </section>

          <section id="support" className="land-section band-deep ocean-copy reveal text-center" aria-labelledby="support-title">
            <h2 id="support-title" className="font-display text-3xl font-medium leading-tight text-deep sm:text-5xl">
              {t.humanTitle}
            </h2>
            <p className="mx-auto mt-4 max-w-[54ch] text-sm leading-6 text-ink">{t.humanBody}</p>
            <p className="mx-auto mt-3 text-sm font-medium text-navy">{t.hoursValue}</p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button type="button" className="btn-brand btn-on-ocean rounded-full px-6 py-3 text-sm font-semibold" onClick={onOpenChat}>
                {t.openWebChat}
              </button>
              <a href={`tel:${business.phoneTel}`} className="btn-ocean-ghost inline-flex items-center rounded-full px-6 py-3 text-sm font-semibold">
                {t.callOrion}
              </a>
            </div>
          </section>

          <p className="land-section band-deep reveal mx-auto max-w-3xl text-center text-sm leading-6 text-ink">
            {t.staffLine}{' '}
            <Link className="font-semibold text-navy underline decoration-brass underline-offset-2 hover:text-brass-ink" to="/login">
              {t.navAdmin}
            </Link>
          </p>

          <footer id="contact" className="land-section band-deep border-t border-white/15 pr-16">
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <span className="logo-plate">
                  <img src="/logo.webp" alt={business.name} className="logo-plate-mark" />
                </span>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink">{t.supportLine}</p>
                <a className="mt-2 inline-block font-display text-lg font-semibold text-navy transition-colors hover:text-brass-ink" href={`tel:${business.phoneTel}`}>
                  <bdi dir="ltr">{business.phoneDisplay}</bdi>
                </a>
                <p className="mt-1 text-sm text-ink">{t.hoursValue}</p>
              </div>
              <nav aria-label={t.navLabel} className="flex flex-col gap-2">
                {SECTION_LINKS.map((link) => (
                  <a key={link.href} href={link.href} className="py-0.5 text-sm font-medium text-ink transition hover:text-navy">
                    {t[link.key]}
                  </a>
                ))}
                <a href="#trust" className="py-0.5 text-sm font-medium text-ink transition hover:text-navy">
                  {t.privacy}
                </a>
              </nav>
              <div>
                <Link to="/login" className="text-sm font-semibold text-navy transition hover:text-brass-ink">
                  {t.navAdmin}
                </Link>
                <p className="mt-2 text-xs leading-5 text-ink">{t.sampleNote}</p>
              </div>
            </div>
            <p className="mt-8 text-xs text-ink">{t.copyright}</p>
          </footer>
        </main>
      </div>
    </div>
  )
}

const SEA_OVERLAP_SECONDS = 1.5

function SceneSky() {
  const galaxyRef = useRef(null)
  const nightRef = useRef(null)

  useEffect(() => {
    const ocean = document.querySelector('.page-shell > .hero-sea')
    const galaxy = galaxyRef.current
    const night = nightRef.current
    if (!ocean || !galaxy || !night) return undefined
    let frame = 0

    const update = () => {
      frame = 0
      const height = window.innerHeight || 1
      const blend = (id) => {
        const section = document.getElementById(id)
        if (!section) return 0
        const start = height * 0.86
        const end = height * 0.2
        return Math.min(1, Math.max(0, (start - section.getBoundingClientRect().top) / (start - end)))
      }
      // Ocean stays first; blue night band next; blank galaxy last.
      const intoBlue = blend('how')
      const intoBlank = blend('trust')
      ocean.style.opacity = String(1 - intoBlue)
      night.style.opacity = String(intoBlue * (1 - intoBlank))
      galaxy.style.opacity = String(intoBlank)
    }
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <>
      <div ref={galaxyRef} className="scene-layer scene-galaxy" aria-hidden="true">
        <div className="scene-stars" />
      </div>
      <div ref={nightRef} className="scene-layer scene-night" aria-hidden="true">
        <div className="scene-stars scene-stars-dim" />
      </div>
    </>
  )
}

function HeroSea() {
  const seaRef = useRef(null)

  useEffect(() => {
    const sea = seaRef.current
    const onScroll = () => sea.style.setProperty('--dive', Math.min(1, Math.max(0, window.scrollY / sea.offsetHeight)))
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const [base, top] = seaRef.current.querySelectorAll('video')
    const abort = new AbortController()
    const { signal } = abort
    let current = base
    let switching = false
    let frame
    let rewind
    let url

    const start = (video) =>
      video.play().then(() => {
        current = video
        base.classList.add('is-on')
        top.classList.toggle('is-on', video === top)
      })
    const resume = () => {
      if (url && !document.hidden && current.paused) start(current).catch(() => {})
    }
    const watch = () => {
      frame = requestAnimationFrame(watch)
      if (switching || !(current.currentTime >= current.duration - SEA_OVERLAP_SECONDS)) return
      const previous = current
      switching = true
      start(previous === base ? top : base)
        .then(() => {
          rewind = setTimeout(() => {
            previous.pause()
            previous.currentTime = 0
            switching = false
          }, 900)
        })
        .catch(() => {
          switching = false
        })
    }

    frame = requestAnimationFrame(watch)
    document.addEventListener('visibilitychange', resume, { signal })
    document.addEventListener('touchend', resume, { signal, passive: true })

    const phone = window.matchMedia('(max-width: 640px) and (orientation: portrait)').matches
    fetch(phone ? '/hero-sea-phone.mp4' : '/hero-sea.mp4', { signal })
      .then((response) => (response.ok ? response.blob() : Promise.reject(response.status)))
      .then((blob) => {
        if (signal.aborted) return
        url = URL.createObjectURL(blob)
        base.src = url
        top.src = url
        resume()
      })
      .catch(() => {})

    return () => {
      abort.abort()
      cancelAnimationFrame(frame)
      clearTimeout(rewind)
      for (const video of [base, top]) {
        video.pause()
        video.removeAttribute('src')
        video.load()
      }
      if (url) URL.revokeObjectURL(url)
    }
  }, [])

  return (
    <div ref={seaRef} className="hero-sea" aria-hidden="true">
      <div className="hero-sea-frame">
        <video muted playsInline preload="auto" disablePictureInPicture tabIndex={-1} />
        <video muted playsInline preload="auto" disablePictureInPicture tabIndex={-1} />
      </div>
    </div>
  )
}

function Fact({ children }) {
  return (
    <li className="fact-card land-card flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium sm:px-4 sm:py-3 sm:text-sm">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brass" />
      <span>{children}</span>
    </li>
  )
}

function TrustItem({ title, body }) {
  return (
    <li className="land-card fact-card rounded-xl px-4 py-4 text-start">
      <p className="font-display text-base font-semibold text-deep">{title}</p>
      <p className="mt-1 text-sm leading-6 text-ink">{body}</p>
    </li>
  )
}

function LangSwitch({ locale, onLocale }) {
  return (
    <div className="flex rounded-full border border-navy/15 bg-navy/5 p-0.5 text-xs font-semibold">
      {['en', 'ur'].map((code) => (
        <button
          key={code}
          type="button"
          className={`rounded-full px-2.5 py-1.5 uppercase transition ${locale === code ? 'bg-navy text-white' : 'text-ink hover:bg-navy/10'}`}
          onClick={() => onLocale(code)}
          aria-pressed={locale === code}
        >
          {code}
        </button>
      ))}
    </div>
  )
}
