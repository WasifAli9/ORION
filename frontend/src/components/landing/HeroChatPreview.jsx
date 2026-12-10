import { useEffect, useRef, useState } from 'react'

const USER_IN_MS = 300
const TYPING_MS = 1200
const WORD_MS = 34
const SOURCES_IN_MS = 400
const HOLD_MS = 3000
const FADE_OUT_MS = 480

const SAMPLES = [
  {
    id: 'accounts',
    dir: 'ltr',
    user: 'What documents do I need to open an account?',
    reply:
      'I can help with that. From the uploaded business documents, here are the requirements that appear in the knowledge base…',
    sources: ['Account Opening Guide.pdf', 'CNIC Checklist.md', 'Fee Schedule.pdf'],
  },
  {
    id: 'hours',
    dir: 'ltr',
    user: 'What are your branch opening hours?',
    reply:
      'Branch hours in the uploaded guide are typically 9:00 AM to 5:00 PM on weekdays. Some branches close earlier on Fridays — check the schedule for your city.',
    sources: ['Branch Hours Guide.pdf', 'Service Timings.md'],
  },
  {
    id: 'urdu',
    dir: 'rtl',
    user: 'میرا ڈیبٹ کارڈ بلاک ہو گیا ہے۔ کیا کروں؟',
    reply:
      'اپ لوڈ شدہ رہنمائی کے مطابق کارڈ فوری طور پر ایپ یا ہیلپ لائن سے بلاک کریں، پھر قریبی برانچ میں شناختی دستاویز لے کر دوبارہ اجراء کی درخواست دیں۔',
    sources: ['Card Blocking Guide.pdf', 'Digital Banking.md', 'Branch Services.pdf'],
  },
]

const PHASE = {
  user: 'user',
  typing: 'typing',
  reply: 'reply',
  sources: 'sources',
  hold: 'hold',
  fade: 'fade',
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function splitWords(text) {
  return text.trim().split(/\s+/).filter(Boolean)
}

export default function HeroChatPreview({ t }) {
  const rootRef = useRef(null)
  const timersRef = useRef([])
  const activeRef = useRef(true)
  const sampleIndexRef = useRef(0)
  const reducedRef = useRef(prefersReducedMotion())

  const [sampleIndex, setSampleIndex] = useState(0)
  const [phase, setPhase] = useState(() => (reducedRef.current ? PHASE.hold : PHASE.user))
  const [visibleWords, setVisibleWords] = useState(() =>
    reducedRef.current ? splitWords(SAMPLES[0].reply).length : 0,
  )
  const [cycle, setCycle] = useState(0)
  const [inView, setInView] = useState(true)
  const [pageVisible, setPageVisible] = useState(
    () => typeof document === 'undefined' || document.visibilityState !== 'hidden',
  )

  const reduced = reducedRef.current
  const sample = SAMPLES[sampleIndex]
  const words = splitWords(sample.reply)
  const running = !reduced && inView && pageVisible

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id))
    timersRef.current = []
  }

  const schedule = (fn, ms) => {
    const id = window.setTimeout(fn, ms)
    timersRef.current.push(id)
    return id
  }

  useEffect(() => {
    const node = rootRef.current
    if (!node || !('IntersectionObserver' in window)) return undefined
    const io = new IntersectionObserver(
      ([entry]) => setInView(Boolean(entry?.isIntersecting)),
      { threshold: 0.25 },
    )
    io.observe(node)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const onVisibility = () => setPageVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    activeRef.current = true
    return () => {
      activeRef.current = false
      clearTimers()
    }
  }, [])

  useEffect(() => {
    clearTimers()
    if (reduced) {
      sampleIndexRef.current = 0
      setSampleIndex(0)
      setPhase(PHASE.hold)
      setVisibleWords(splitWords(SAMPLES[0].reply).length)
      return undefined
    }
    if (!running) return undefined

    const index = sampleIndexRef.current
    const current = SAMPLES[index]
    const replyWords = splitWords(current.reply)

    setSampleIndex(index)
    setPhase(PHASE.user)
    setVisibleWords(0)

    schedule(() => {
      if (!activeRef.current) return
      setPhase(PHASE.typing)
      schedule(() => {
        if (!activeRef.current) return
        setPhase(PHASE.reply)

        let word = 0
        const streamNext = () => {
          if (!activeRef.current) return
          word += 1
          setVisibleWords(word)
          if (word < replyWords.length) {
            schedule(streamNext, WORD_MS)
            return
          }
          setPhase(PHASE.sources)
          schedule(() => {
            if (!activeRef.current) return
            setPhase(PHASE.hold)
            schedule(() => {
              if (!activeRef.current) return
              setPhase(PHASE.fade)
              schedule(() => {
                if (!activeRef.current) return
                sampleIndexRef.current = (sampleIndexRef.current + 1) % SAMPLES.length
                setCycle((value) => value + 1)
              }, FADE_OUT_MS)
            }, HOLD_MS)
          }, SOURCES_IN_MS)
        }
        streamNext()
      }, TYPING_MS)
    }, USER_IN_MS)

    return clearTimers
  }, [running, cycle, reduced])

  const showTyping = !reduced && phase === PHASE.typing
  const showReply =
    reduced || phase === PHASE.reply || phase === PHASE.sources || phase === PHASE.hold || phase === PHASE.fade
  const showSources = reduced || phase === PHASE.sources || phase === PHASE.hold || phase === PHASE.fade
  const showCaret = !reduced && phase === PHASE.reply && visibleWords < words.length
  const fading = !reduced && phase === PHASE.fade
  const userEntering = !reduced && phase === PHASE.user

  const renderedReply = reduced ? SAMPLES[0].reply : words.slice(0, visibleWords).join(' ')
  const activeSample = reduced ? SAMPLES[0] : sample

  return (
    <aside
      ref={rootRef}
      className={`hero-preview fade-up d2${reduced ? ' is-static' : ' is-live'}${fading ? ' is-fading' : ''}`}
      role="region"
      aria-label={t.previewA11yLabel}
    >
      <div className="hero-preview-glow" aria-hidden="true" />

      <div className="hero-preview-chrome" aria-hidden="true">
        <div className="hero-preview-window">
          <span />
          <span />
          <span />
        </div>

        <header className="hero-preview-head">
          <span className={`hero-preview-avatar${showTyping ? ' is-pulsing' : ''}`}>
            <img src="/logo.webp" alt="" className="hero-preview-mark" />
          </span>
          <div className="hero-preview-identity min-w-0">
            <p className="hero-preview-title">{t.previewAgent}</p>
            <p className="hero-preview-status">
              <span className="hero-preview-online" />
              {t.previewStatus}
            </p>
          </div>
        </header>

        <div className="hero-preview-thread" dir={activeSample.dir}>
          <div className={`hero-preview-row is-user${userEntering ? ' is-enter' : ' is-in'}`}>
            <span className="hero-preview-label">{t.previewYou}</span>
            <p className="hero-preview-bubble is-user">{activeSample.user}</p>
          </div>

          {showTyping ? (
            <div className="hero-preview-row is-agent is-in">
              <span className="hero-preview-label">{t.previewAgent}</span>
              <p className="hero-preview-typing">
                <span className="hero-preview-dots">
                  <i />
                  <i />
                  <i />
                </span>
                <span>{t.previewTyping}</span>
              </p>
            </div>
          ) : null}

          {showReply && !showTyping ? (
            <div className="hero-preview-row is-agent is-in">
              <span className="hero-preview-label">{t.previewAgent}</span>
              <p className="hero-preview-bubble is-agent">
                <span className="hero-preview-reply-text">{renderedReply}</span>
                {showCaret ? <span className="hero-preview-caret" /> : null}
              </p>
              {showSources ? (
                <ul className="hero-preview-sources is-in">
                  {activeSample.sources.map((source) => (
                    <li key={source} className="hero-preview-chip">
                      <span className="hero-preview-chip-icon" />
                      {source}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <p className="hero-preview-note">{t.previewNote}</p>
    </aside>
  )
}
