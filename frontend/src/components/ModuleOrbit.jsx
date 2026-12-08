import { useCallback, useEffect, useRef, useState } from 'react'
import { business } from '../config'
import { IconChat, IconCheck, IconPhone, IconShield, IconUser } from './Icons'

const NODES = [
  { side: 'l', title: 'orbitWeb', body: 'orbitWebBody', href: '#how', accent: '#B49A66', icon: 'chat' },
  { side: 'l', title: 'orbitPhone', body: 'orbitPhoneBody', tel: true, accent: '#7BA3C9', icon: 'phone' },
  { side: 'l', title: 'orbitPackages', body: 'orbitPackagesBody', href: '#packages', id: 'packages', accent: '#2E8B75', icon: 'packages' },
  { side: 'l', title: 'orbitBilling', body: 'orbitBillingBody', href: '#billing', id: 'billing', accent: '#C4B48A', icon: 'billing' },
  { side: 'l', title: 'orbitCoverage', body: 'orbitCoverageBody', href: '#coverage', id: 'coverage', accent: '#8FB8B4', icon: 'coverage' },
  { side: 'r', title: 'orbitKnowledge', body: 'orbitKnowledgeBody', href: '#how', accent: '#D4C4A0', icon: 'knowledge' },
  { side: 'r', title: 'orbitLang', body: 'orbitLangBody', href: '#top', accent: '#7BA3C9', icon: 'lang' },
  { side: 'r', title: 'orbitCheck', body: 'orbitCheckBody', href: '#how', accent: '#B49A66', icon: 'check' },
  { side: 'r', title: 'orbitHuman', body: 'orbitHumanBody', href: '#support', accent: '#6E9A8A', icon: 'human' },
  { side: 'r', title: 'orbitPrivacy', body: 'orbitPrivacyBody', href: '#privacy', accent: '#A8C0D4', icon: 'privacy' },
]

const LEFT = [
  ['34.7%', '21.2%'],
  ['30.1%', '34.6%'],
  ['28.5%', '50%'],
  ['30.1%', '65.4%'],
  ['34.7%', '78.8%'],
]

const RIGHT = [
  ['65.3%', '21.2%'],
  ['69.9%', '34.6%'],
  ['71.5%', '50%'],
  ['69.9%', '65.4%'],
  ['65.3%', '78.8%'],
]

export default function ModuleOrbit({ t, onOpenChat }) {
  const mapRef = useRef(null)
  const coreRef = useRef(null)
  const nodeRefs = useRef([])
  const [lines, setLines] = useState([])
  const [active, setActive] = useState(null)
  const [motion, setMotion] = useState(true)

  const layout = useCallback(() => {
    const map = mapRef.current
    const core = coreRef.current
    if (!map || !core || map.clientWidth < 1000) {
      setLines((prev) => (prev.length ? [] : prev))
      return
    }
    const mr = map.getBoundingClientRect()
    const cr = core.getBoundingClientRect()
    const cx = cr.left + cr.width / 2 - mr.left
    const cy = cr.top + cr.height / 2 - mr.top
    const radius = cr.width / 2 + 8
    const next = NODES.map((_, index) => {
      const bub = nodeRefs.current[index]?.querySelector('.orbit-bub')
      if (!bub) return ''
      const br = bub.getBoundingClientRect()
      const bx = br.left + br.width / 2 - mr.left
      const by = br.top + br.height / 2 - mr.top
      const dx = bx - cx
      const dy = by - cy
      const len = Math.hypot(dx, dy) || 1
      const x1 = cx + (dx / len) * radius
      const y1 = cy + (dy / len) * radius
      const x2 = bx - (dx / len) * (br.width / 2 + 2)
      const y2 = by - (dy / len) * (br.height / 2 + 2)
      return `M${x2.toFixed(1)},${y2.toFixed(1)} L${x1.toFixed(1)},${y1.toFixed(1)}`
    })
    setLines((prev) => (prev.length === next.length && prev.every((line, index) => line === next[index]) ? prev : next))
  }, [])

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => setMotion(!reduce.matches)
    apply()
    reduce.addEventListener('change', apply)
    const map = mapRef.current
    const observer = new ResizeObserver(() => layout())
    if (map) observer.observe(map)
    layout()
    return () => {
      reduce.removeEventListener('change', apply)
      observer.disconnect()
    }
  }, [layout, t])

  return (
    <section className="orbit" aria-label={t.orbitTitle}>
      <div className="orbit-head">
        <p className="orbit-eye">{t.orbitEye}</p>
        <h2>{t.orbitTitle}</h2>
        <p>{t.orbitBody}</p>
      </div>
      <div className="orbit-map" ref={mapRef}>
        <svg className="orbit-lines" aria-hidden="true">
          {lines.map((d, index) => (
            d ? (
              <g key={NODES[index].title}>
                <path d={d} className={active === index ? 'is-on' : ''} style={{ '--c': NODES[index].accent }} />
                {motion ? (
                  <circle r="2.4">
                    <animateMotion dur="2.4s" begin={`${(index * 0.27).toFixed(2)}s`} repeatCount="indefinite" path={d} />
                  </circle>
                ) : null}
              </g>
            ) : null
          ))}
        </svg>
        <div className="orbit-core" ref={coreRef}>
          <img src="/logo.png" alt={business.name} className="orbit-logo" />
        </div>
        {NODES.map((node, index) => {
          const spot = node.side === 'l' ? LEFT[index] : RIGHT[index - 5]
          const label = (
            <span className="orbit-copy">
              <b>{t[node.title]}</b>
              <span>{t[node.body]}</span>
            </span>
          )
          const props = {
            className: `orbit-node${node.side === 'l' ? ' is-left' : ''}`,
            id: node.id,
            style: { left: spot[0], top: spot[1], '--c': node.accent },
            onMouseEnter: () => setActive(index),
            onMouseLeave: () => setActive(null),
            onFocus: () => setActive(index),
            onBlur: () => setActive(null),
          }
          const bind = (el) => {
            nodeRefs.current[index] = el
          }
          const inner = (
            <>
              {node.side === 'l' ? label : null}
              <span className="orbit-bub">{glyph(node.icon)}</span>
              {node.side === 'r' ? label : null}
            </>
          )
          if (node.tel) {
            return (
              <a key={node.title} {...props} ref={bind} href={`tel:${business.phoneTel}`}>
                {inner}
              </a>
            )
          }
          if (node.icon === 'chat') {
            return (
              <button key={node.title} {...props} ref={bind} type="button" onClick={onOpenChat}>
                {inner}
              </button>
            )
          }
          return (
            <a key={node.title} {...props} ref={bind} href={node.href}>
              {inner}
            </a>
          )
        })}
      </div>
    </section>
  )
}

function glyph(name) {
  if (name === 'chat') return <IconChat className="h-6 w-6" />
  if (name === 'phone') return <IconPhone className="h-6 w-6" />
  if (name === 'coverage') return <IconShield className="h-6 w-6" />
  if (name === 'check') return <IconCheck className="h-6 w-6" />
  if (name === 'human') return <IconUser className="h-6 w-6" />
  if (name === 'packages') return <IconPackages />
  if (name === 'billing') return <IconBilling />
  if (name === 'knowledge') return <IconBook />
  if (name === 'lang') return <IconLang />
  return <IconLock />
}

function IconPackages() {
  return (
    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 8.5 12 5l7 3.5v7L12 19l-7-3.5v-7Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M12 12.2 19 8.5M12 12.2V19M12 12.2 5 8.5" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  )
}

function IconBilling() {
  return (
    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7 4.5h10v15l-2-1.2-2 1.2-2-1.2-2 1.2-2-1.2V4.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M9.5 9h5M9.5 12.5h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

function IconBook() {
  return (
    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 5.5h9.5A2.5 2.5 0 0 1 18 8v11H8.2A2.2 2.2 0 0 0 6 21.2V5.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M6 5.5h9.5A2.5 2.5 0 0 1 18 8H8.2A2.2 2.2 0 0 0 6 10.2" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  )
}

function IconLang() {
  return (
    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="7.2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M4.8 12h14.4M12 4.8c1.8 2 2.8 4.4 2.8 7.2s-1 5.2-2.8 7.2c-1.8-2-2.8-4.4-2.8-7.2s1-5.2 2.8-7.2Z" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  )
}

function IconLock() {
  return (
    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="6" y="10.5" width="12" height="8.5" rx="1.6" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8.5 10.5V8.2a3.5 3.5 0 0 1 7 0v2.3" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  )
}
