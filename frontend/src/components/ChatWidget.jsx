import { useEffect, useMemo, useRef, useState } from 'react'
import { MESSAGE_MAX, RECONNECT_LIMIT, SESSION_TTL_MS } from '../config'
import {
  classifyTurn,
  declineFollowUp,
  operatorAck,
  operatorGreeting,
  previewReply,
  wantsHuman,
} from '../demoEngine'
import { copy } from '../i18n'
import { clearSession, loadSession, saveSession } from '../session'
import { IconChat, IconCheck, IconClose, IconMic, IconSend } from './Icons'

function uid() {
  return crypto.randomUUID()
}

function greetingMessage(text) {
  return { id: 'greeting', role: 'ai', text, animate: false }
}

export default function ChatWidget({ locale, onLocale, open, onOpenChange, presentation }) {
  const t = copy[locale] ?? copy.en
  const stored = useMemo(() => loadSession(SESSION_TTL_MS), [])
  const [messages, setMessages] = useState(() => stored?.messages ?? [greetingMessage(t.greeting)])
  const [phase, setPhase] = useState(stored?.phase ?? 'chat')
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [listening, setListening] = useState(false)
  const [voiceNote, setVoiceNote] = useState('')
  const [voiceError, setVoiceError] = useState('')
  const [sheet, setSheet] = useState(null)
  const [rating, setRating] = useState(stored?.rating ?? null)
  const [connection, setConnection] = useState('ready')
  const [attempt, setAttempt] = useState(0)
  const [waitKind, setWaitKind] = useState(null)
  const threadRef = useRef(null)
  const inputRef = useRef(null)
  const recognitionRef = useRef(null)
  const sessionId = useRef(stored?.id ?? uid())
  const acked = useRef(new Set(stored?.acked ?? []))
  const busy = useRef(false)

  useEffect(() => {
    setMessages((current) => {
      if (current.length === 1 && current[0].id === 'greeting') {
        return [greetingMessage(t.greeting)]
      }
      return current
    })
  }, [t.greeting])

  useEffect(() => {
    if (phase === 'done') return
    saveSession({
      id: sessionId.current,
      phase,
      rating,
      messages,
      acked: [...acked.current],
    })
  }, [messages, phase, rating])

  useEffect(() => {
    const node = threadRef.current
    if (!node) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    node.scrollTo({ top: node.scrollHeight, behavior: reduce ? 'auto' : 'smooth' })
  }, [messages, pending, open, sheet])

  useEffect(() => {
    if (!open) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    inputRef.current?.focus()
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  useEffect(() => {
    function onKey(event) {
      if (event.key !== 'Escape' || !open) return
      if (sheet) setSheet(null)
      else onOpenChange(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, sheet, onOpenChange])

  useEffect(() => () => recognitionRef.current?.abort(), [])

  function push(message) {
    setMessages((current) => [...current, { animate: true, ...message }])
  }

  async function handoff() {
    push({ id: uid(), role: 'system', text: t.waiting })
    setWaitKind('human')
    await wait(900)
    push({ id: uid(), role: 'system', text: t.joined })
    push({ id: uid(), role: 'operator', text: operatorGreeting(locale) })
    setPhase('operator')
  }

  async function sendText(raw) {
    const text = raw.trim()
    if (!text || text.length > MESSAGE_MAX || busy.current || phase === 'rating' || phase === 'done') return
    const requestId = uid()
    if (acked.current.has(requestId)) return
    busy.current = true
    acked.current.add(requestId)
    setPending(true)

    const turn = classifyTurn(text)
    push({ id: uid(), role: 'customer', text, requestId, ...turn })
    setDraft('')
    setVoiceNote('')
    setVoiceError('')

    try {
      if (phase === 'operator') {
        setWaitKind('human')
        await wait(700)
        push({ id: uid(), role: 'operator', text: operatorAck(locale) })
        return
      }

      if (wantsHuman(text)) {
        await handoff()
        return
      }

      setWaitKind('ai')
      const answer = await previewReply(text, locale)
      push({ id: uid(), role: 'ai', ...answer })
      setConnection('ready')
      setAttempt(0)
    } catch {
      await reconnect()
    } finally {
      setWaitKind(null)
      setPending(false)
      busy.current = false
    }
  }

  async function reconnect() {
    setConnection('reconnecting')
    for (let next = 1; next <= RECONNECT_LIMIT; next += 1) {
      setAttempt(next)
      await wait(400 * next)
    }
    setConnection('offline')
  }

  async function onTalkHuman() {
    if (busy.current || phase !== 'chat') return
    busy.current = true
    setPending(true)
    push({ id: uid(), role: 'customer', text: t.talkHuman, ...classifyTurn('human') })
    try {
      await handoff()
    } finally {
      setWaitKind(null)
      setPending(false)
      busy.current = false
    }
  }

  async function onNoThanks() {
    if (busy.current || phase !== 'chat') return
    busy.current = true
    setPending(true)
    setWaitKind('ai')
    push({ id: uid(), role: 'customer', text: t.noThanks, intent: 'general', sentiment: 'neutral' })
    try {
      await wait(600)
      push({ id: uid(), role: 'ai', text: declineFollowUp(locale) })
    } finally {
      setWaitKind(null)
      setPending(false)
      busy.current = false
    }
  }

  function finish(nextRating) {
    setRating(nextRating)
    setPhase('done')
    setSheet(null)
    saveSession({
      id: sessionId.current,
      phase: 'done',
      rating: nextRating,
      messages,
      acked: [...acked.current],
    })
  }

  function startNew() {
    clearSession()
    sessionId.current = uid()
    acked.current = new Set()
    setMessages([greetingMessage(t.greeting)])
    setPhase('chat')
    setRating(null)
    setDraft('')
    setConnection('ready')
    setAttempt(0)
    setSheet(null)
  }

  function startVoice() {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Ctor) {
      setVoiceError(t.voiceUnsupported)
      return
    }
    const recognition = new Ctor()
    recognition.lang = locale === 'ur' ? 'ur-PK' : 'en-US'
    recognition.interimResults = true
    recognition.onresult = (event) => {
      const heard = Array.from(event.results).map((result) => result[0].transcript).join(' ')
      setDraft(heard.slice(0, MESSAGE_MAX))
      if (event.results[event.results.length - 1].isFinal) setVoiceNote(t.voiceConfirm)
    }
    recognition.onerror = () => {
      setVoiceError(t.voiceDenied)
      setListening(false)
    }
    recognition.onend = () => setListening(false)
    recognitionRef.current = recognition
    setVoiceError('')
    setListening(true)
    recognition.start()
  }

  function stopVoice() {
    recognitionRef.current?.stop()
    setListening(false)
  }

  const statusLabel = connection === 'ready' ? t.ready : connection === 'offline' ? t.offline : t.reconnecting
  const statusColor = connection === 'ready' ? 'bg-success' : connection === 'offline' ? 'bg-critical' : 'bg-warning'

  if (!open) {
    return (
      <button
        type="button"
        className="btn-brand fixed bottom-5 right-5 z-40 grid h-14 w-14 place-items-center rounded-full shadow-panel"
        onClick={() => onOpenChange(true)}
        aria-label={t.openChat}
      >
        <IconChat className="h-6 w-6" />
      </button>
    )
  }

  return (
    <section
      dir={t.dir}
      lang={locale}
      className="glass-panel panel-in fixed inset-0 z-40 flex h-[100dvh] w-full flex-col overflow-hidden md:inset-y-0 md:left-auto md:right-0 md:h-[100dvh] md:w-[480px]"
      aria-label={t.widgetTitle}
    >
      <header className="flex items-start gap-3 bg-deep px-4 py-3 text-white">
        <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${statusColor}`} />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-sm font-semibold">{t.widgetTitle}</h2>
          <p className="text-xs text-white/75">
            {t.widgetStatus} · {statusLabel}
            {connection === 'reconnecting' ? ` · ${t.attempt} ${attempt} ${t.of} ${RECONNECT_LIMIT}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {['en', 'ur'].map((code) => (
            <button
              key={code}
              type="button"
              className={`rounded-md px-1.5 py-1 text-[11px] font-semibold uppercase ${locale === code ? 'bg-white text-deep' : 'text-white/70 hover:text-white'}`}
              onClick={() => onLocale(code)}
              aria-pressed={locale === code}
            >
              {code}
            </button>
          ))}
          <button type="button" className="rounded-md p-1.5 text-white/80 hover:bg-white/10 hover:text-white" onClick={() => onOpenChange(false)} aria-label={t.close}>
            <IconClose />
          </button>
        </div>
      </header>

      <p className="border-b border-navy/5 px-4 py-2 text-[11px] leading-5 text-ink">{t.disclosure}</p>
      {presentation ? (
        <p className="bg-warning/20 px-4 py-1 text-[11px] font-medium text-deep">{t.presentation}</p>
      ) : null}
      {connection !== 'ready' ? (
        <p className="bg-warning/25 px-4 py-2 text-xs text-deep" role="status">
          {connection === 'offline'
            ? t.offline
            : `${t.reconnecting}. ${t.attempt} ${attempt} ${t.of} ${RECONNECT_LIMIT}.`}
        </p>
      ) : null}

      <div ref={threadRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages.map((message) => (
          <Message key={message.id} message={message} t={t} presentation={presentation} actionsEnabled={phase === 'chat' && !pending} onTalkHuman={onTalkHuman} onNoThanks={onNoThanks} />
        ))}
        {pending && waitKind === 'ai' ? (
          <p className="flex items-center gap-2 text-xs text-ink">
            <span className="flex gap-1" aria-hidden="true">
              <span className="dot-pulse h-1.5 w-1.5 rounded-full bg-teal-deep" />
              <span className="dot-pulse h-1.5 w-1.5 rounded-full bg-teal-deep [animation-delay:150ms]" />
              <span className="dot-pulse h-1.5 w-1.5 rounded-full bg-teal-deep [animation-delay:300ms]" />
            </span>
            {t.preparing}
          </p>
        ) : null}
      </div>

      {phase === 'rating' ? (
        <RatingBar t={t} onRate={finish} onSkip={() => finish(null)} />
      ) : null}
      {phase === 'done' ? (
        <div className="border-t border-navy/5 px-4 py-3">
          <p className="text-sm text-deep">{rating ? t.thanks : t.skipped}</p>
          <button type="button" className="btn-brand mt-3 rounded-control px-3 py-2 text-sm font-semibold" onClick={startNew}>
            {t.newChat}
          </button>
        </div>
      ) : null}

      {phase === 'chat' || phase === 'operator' ? (
        <form
          className="border-t border-white/80 px-3 pb-3 pt-2"
          onSubmit={(event) => {
            event.preventDefault()
            sendText(draft)
          }}
        >
          {voiceNote ? <p className="px-1 pb-1 text-xs text-teal-deep">{voiceNote}</p> : null}
          {voiceError ? <p className="px-1 pb-1 text-xs text-critical" role="alert">{voiceError}</p> : null}
          {listening ? <p className="px-1 pb-1 text-xs text-navy">{t.listening}</p> : null}
          <div className="flex items-end gap-2 rounded-card border border-navy/10 bg-white/80 p-1.5 shadow-soft">
            <label className="sr-only" htmlFor="orion-draft">{t.placeholder}</label>
            <textarea
              id="orion-draft"
              ref={inputRef}
              rows={1}
              maxLength={MESSAGE_MAX}
              value={draft}
              placeholder={t.placeholder}
              className="max-h-28 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-deep outline-none placeholder:text-ink/70"
              onChange={(event) => {
                setDraft(event.target.value.slice(0, MESSAGE_MAX))
                event.target.style.height = 'auto'
                event.target.style.height = `${Math.min(event.target.scrollHeight, 112)}px`
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  sendText(draft)
                }
              }}
            />
            <button
              type="button"
              className={`grid h-9 w-9 place-items-center rounded-full transition hover:bg-mist ${listening ? 'bg-critical/10 text-critical' : 'text-navy'}`}
              aria-label={t.mic}
              aria-pressed={listening}
              onClick={listening ? stopVoice : startVoice}
            >
              <IconMic />
            </button>
            <button
              type="submit"
              className="btn-brand grid h-9 w-9 place-items-center rounded-full disabled:cursor-not-allowed disabled:opacity-40"
              aria-label={t.send}
              disabled={pending || draft.trim().length === 0}
            >
              <IconSend />
            </button>
          </div>
          <div className="mt-1 flex items-center justify-between px-1 text-[11px] text-ink">
            <span>{draft.length > 0 ? `${draft.length}/${MESSAGE_MAX} ${t.chars}` : ''}</span>
          </div>
          <div className="mt-1 flex items-center justify-between px-1">
            <button type="button" className="text-xs font-medium text-teal-deep underline-offset-2 hover:underline disabled:opacity-40" onClick={onTalkHuman} disabled={phase === 'operator' || pending}>
              {t.talkHuman}
            </button>
            <button type="button" className="text-xs text-ink hover:text-deep" onClick={() => setSheet('end')}>
              {t.endChat}
            </button>
          </div>
        </form>
      ) : null}

      {sheet === 'end' ? (
        <div className="absolute inset-0 grid place-items-end bg-deep/30 p-4 backdrop-blur-sm">
          <div className="w-full rounded-card bg-white p-4 shadow-panel" role="dialog" aria-modal="true" aria-labelledby="end-title">
            <h3 id="end-title" className="font-display text-base font-semibold">{t.endTitle}</h3>
            <p className="mt-1 text-sm text-ink">{t.endBody}</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="rounded-control px-3 py-2 text-sm text-navy hover:bg-mist" onClick={() => setSheet(null)}>
                {t.keepChatting}
              </button>
              <button
                type="button"
                className="rounded-control bg-deep px-3 py-2 text-sm font-semibold text-white hover:bg-navy"
                onClick={() => {
                  setSheet(null)
                  setPhase('rating')
                }}
              >
                {t.confirmEnd}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}

function Message({ message, t, presentation, actionsEnabled, onTalkHuman, onNoThanks }) {
  if (message.role === 'system') {
    return <p className={`text-center text-xs leading-5 text-ink ${message.animate ? 'rise' : ''}`}>{message.text}</p>
  }

  const mine = message.role === 'customer'
  const operator = message.role === 'operator'
  const label = mine ? t.you : operator ? t.operator : t.agent

  return (
    <article className={`${mine ? 'ms-auto max-w-[85%]' : 'me-auto max-w-[90%]'} ${message.animate ? 'rise' : ''}`}>
      <p className={`mb-1 text-[11px] font-medium text-ink ${mine ? 'text-end' : ''}`}>{label}</p>
      <div
        className={
          mine
            ? 'rounded-card rounded-br-md bg-teal-deep px-3 py-2 text-sm leading-6 text-white'
            : `glass-bubble rounded-card rounded-bl-md px-3 py-2 text-sm leading-6 text-deep ${operator ? 'border-s-2 border-navy' : ''}`
        }
      >
        <p>{message.text}</p>
        {message.sources?.length ? (
          <ul className="mt-2 space-y-1">
            {message.sources.map((source) => (
              <li key={`${source.title}-${source.section}-${source.page}`} className="flex items-start gap-1 text-[11px] text-teal-deep">
                <IconCheck className="mt-0.5 shrink-0" />
                <span>
                  {source.url ? (
                    <a className="underline underline-offset-2" href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
                  ) : source.title}
                  {source.section ? ` · ${source.section}` : ''}
                  {source.page ? ` · ${t.page} ${source.page}` : ''}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {message.claimsChecked ? (
          <p className="mt-1 text-[11px] text-success">{message.claimsChecked} {t.claims}</p>
        ) : null}
        {message.offerEscalation ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="rounded-control border border-navy/15 bg-white px-2.5 py-1.5 text-xs font-medium text-navy hover:border-teal disabled:opacity-40" onClick={onTalkHuman} disabled={!actionsEnabled}>
              {t.talkPerson}
            </button>
            <button type="button" className="rounded-control px-2.5 py-1.5 text-xs font-semibold text-teal-deep hover:bg-white/70 disabled:opacity-40" onClick={onNoThanks} disabled={!actionsEnabled}>
              {t.noThanks}
            </button>
          </div>
        ) : null}
      </div>
      {presentation && mine ? (
        <p className="mt-1 text-end text-[11px] text-ink">
          {t.intent}: {message.intent} · {t.sentiment}: {t[message.sentiment] ?? message.sentiment}
        </p>
      ) : null}
    </article>
  )
}

function RatingBar({ t, onRate, onSkip }) {
  return (
    <div className="border-t border-navy/5 px-4 py-3">
      <p className="text-sm font-medium text-deep">{t.rateTitle}</p>
      <p className="text-xs text-ink">{t.rateOptional}</p>
      <div className="mt-2 flex gap-2">
        {[1, 2, 3, 4, 5].map((score) => (
          <button
            key={score}
            type="button"
            className="grid h-9 w-9 place-items-center rounded-control border border-navy/10 bg-white text-sm font-semibold text-navy transition hover:-translate-y-px hover:border-teal hover:bg-mist"
            onClick={() => onRate(score)}
          >
            {score}
          </button>
        ))}
      </div>
      <button type="button" className="mt-2 text-xs text-ink hover:text-deep" onClick={onSkip}>{t.skip}</button>
    </div>
  )
}

function wait(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}
