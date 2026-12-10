import { useEffect, useMemo, useRef, useState } from 'react'
import { connectChat } from '../chatSocket'
import { newId } from '../id'
import { ChatText } from '../chatText'
import { MESSAGE_MAX, RECONNECT_LIMIT, SESSION_TTL_MS } from '../config'
import { copy } from '../i18n'
import { clearSession, loadSession, saveSession } from '../session'
import { IconClose, IconMic, IconSend } from './Icons'
import ThemeButton from './ThemeButton'

function uid() {
  return newId()
}

function greetingMessage(text) {
  return { id: 'greeting', role: 'ai', text, animate: false }
}

export default function ChatWidget({ locale, onLocale, open, onOpenChange, presentation, theme, resolved, onTheme }) {
  const t = copy[locale] ?? copy.en
  const stored = useMemo(() => loadSession(SESSION_TTL_MS), [])
  const [messages, setMessages] = useState(() => stored?.messages?.filter((m) => m.id !== 'streaming') ?? [greetingMessage(t.greeting)])
  const [phase, setPhase] = useState(stored?.phase ?? 'chat')
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [listening, setListening] = useState(false)
  const [voiceNote, setVoiceNote] = useState('')
  const [voiceError, setVoiceError] = useState('')
  const [sheet, setSheet] = useState(null)
  const [rating, setRating] = useState(stored?.rating ?? null)
  const [connection, setConnection] = useState('reconnecting')
  const [attempt, setAttempt] = useState(0)
  const [waitKind, setWaitKind] = useState(null)
  const [callbackPhone, setCallbackPhone] = useState('')
  const [callbackTime, setCallbackTime] = useState('')
  const [callbackConsent, setCallbackConsent] = useState(false)
  const threadRef = useRef(null)
  const inputRef = useRef(null)
  const recognitionRef = useRef(null)
  const sessionId = useRef(stored?.live ? stored.id : uid())
  const [serverId, setServerId] = useState(stored?.live ? stored.id : '')
  const [chatKey, setChatKey] = useState(0)
  const busy = useRef(false)
  const socketRef = useRef(null)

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
      id: serverId || sessionId.current,
      live: Boolean(serverId),
      phase,
      rating,
      messages,
    })
  }, [messages, phase, rating, serverId])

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

  useEffect(() => {
    const conn = connectChat({
      conversationId: serverId,
      onStatus: (status, next) => {
        setConnection(status)
        setAttempt(next || 0)
      },
      onSession: (id) => {
        sessionId.current = id
        setServerId(id)
      },
      onEvent: (event) => {
        if (event.type === 'operator_joined') {
          push({ id: uid(), role: 'system', text: t.joined })
          setPhase('operator')
        } else if (event.type === 'operator_message') {
          push({ id: uid(), role: 'operator', text: event.text })
          setPhase('operator')
        } else if (event.type === 'operator_left') {
          push({ id: uid(), role: 'system', text: t.left })
          setPhase((current) => (current === 'done' || current === 'rating' ? current : 'chat'))
        } else if (event.type === 'partial') {
          const draft = { id: 'streaming', role: 'ai', text: event.text }
          setMessages((current) => [...current.filter((m) => m.id !== 'streaming'), draft])
        } else if (event.type === 'wait_expired') {
          setPhase('timeout')
        } else if (event.type === 'closed') {
          setPhase((current) => (current === 'done' ? current : 'rating'))
        }
      },
    })
    socketRef.current = conn
    return () => conn.close()
  }, [chatKey])

  function push(message) {
    setMessages((current) => [...current, { animate: true, ...message }])
  }

  function showReply(event) {
    // The finished reply takes the place of the lines shown while it was being written.
    setMessages((current) => current.filter((m) => m.id !== 'streaming'))
    if (event.type === 'answer') {
      push({
        id: event.id || uid(),
        role: 'ai',
        text: event.text,
        claimsChecked: event.claimsChecked,
        intent: event.intent,
        outcome: event.outcome,
        offerEscalation: event.outcome === 'cannot_confirm',
      })
      setPhase((current) => (current === 'waiting' ? 'chat' : current))
      return
    }
    if (event.type === 'escalated') {
      push({ id: uid(), role: 'system', text: t.waiting })
      setPhase('waiting')
      return
    }
    if (event.type === 'received' || event.type === 'resumed' || event.type === 'closed') return
    if (event.type === 'callback_saved') {
      push({ id: uid(), role: 'system', text: t.callbackSaved })
      return
    }
    push({ id: uid(), role: 'system', text: event.message || t.serverError })
  }

  async function sendText(raw) {
    const text = raw.trim()
    if (!text || text.length > MESSAGE_MAX || busy.current || phase === 'rating' || phase === 'done' || phase === 'timeout') return
    busy.current = true
    setPending(true)
    setWaitKind(phase === 'chat' ? 'ai' : 'human')
    push({ id: uid(), role: 'customer', text })
    setDraft('')
    setVoiceNote('')
    setVoiceError('')
    try {
      const event = await socketRef.current.sendMessage(text, locale)
      showReply(event)
    } finally {
      setWaitKind(null)
      setPending(false)
      busy.current = false
    }
  }

  async function onTalkHuman() {
    if (busy.current || phase !== 'chat') return
    busy.current = true
    setPending(true)
    setWaitKind('human')
    push({ id: uid(), role: 'customer', text: t.talkHuman })
    try {
      const event = await socketRef.current.requestHuman()
      showReply(event)
    } finally {
      setWaitKind(null)
      setPending(false)
      busy.current = false
    }
  }

  function onNoThanks() {
    sendText(t.noThanks)
  }

  function finish(nextRating) {
    setRating(nextRating)
    setPhase('done')
    setSheet(null)
    socketRef.current?.end()
    saveSession({
      id: serverId || sessionId.current,
      live: Boolean(serverId),
      phase: 'done',
      rating: nextRating,
      messages,
    })
  }

  function startNew() {
    socketRef.current?.end()
    clearSession()
    sessionId.current = uid()
    setServerId('')
    setMessages([greetingMessage(t.greeting)])
    setPhase('chat')
    setRating(null)
    setDraft('')
    setConnection('reconnecting')
    setAttempt(0)
    setSheet(null)
    setChatKey((key) => key + 1)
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
          className="logo-launch fixed bottom-5 right-5 z-40 grid h-14 w-14 place-items-center rounded-full transition hover:scale-105"
          onClick={() => onOpenChange(true)}
          aria-label={t.openChat}
        >
          <img src="/logo.webp" alt="" className="h-auto w-[72%] object-contain" />
        </button>
    )
  }

  return (
    <section
      dir={t.dir}
      lang={locale}
      className="chat-panel glass-panel panel-in fixed inset-0 z-40 flex h-[100dvh] w-full flex-col overflow-hidden md:inset-y-0 md:left-auto md:right-0 md:h-[100dvh] md:w-[480px]"
      aria-label={t.widgetTitle}
    >
      <header className="chat-head">
        <img src="/logo.webp" alt="" className="chat-mark" />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-sm font-semibold text-navy">{t.widgetTitle}</h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink">
            {connection !== 'ready' ? <span className={`live-dot h-2 w-2 shrink-0 rounded-full ${statusColor}`} /> : null}
            <span>
              {t.widgetStatus}
              {connection !== 'ready' ? ` · ${statusLabel}` : ''}
              {connection === 'reconnecting' ? ` · ${t.attempt} ${attempt} ${t.of} ${RECONNECT_LIMIT}` : ''}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-1">
          <ThemeButton mode={theme} resolved={resolved} onTheme={onTheme} t={t} />
          {['en', 'ur'].map((code) => (
            <button
              key={code}
              type="button"
              className={`chat-lang ${locale === code ? 'is-on' : ''}`}
              onClick={() => onLocale(code)}
              aria-pressed={locale === code}
            >
              {code}
            </button>
          ))}
          <button type="button" className="icon-btn" onClick={() => onOpenChange(false)} aria-label={t.close}>
            <IconClose />
          </button>
        </div>
      </header>

      <p className="chat-note">{t.disclosure}</p>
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

      <div ref={threadRef} className="chat-thread flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages.map((message) => (
          <Message key={message.id} message={message} t={t} presentation={presentation} actionsEnabled={phase === 'chat' && !pending} onTalkHuman={onTalkHuman} onNoThanks={onNoThanks} />
        ))}
        {pending && waitKind === 'ai' && messages.at(-1)?.id !== 'streaming' ? (
          <p className="flex items-center gap-2 text-xs text-ink">
            <span className="flex gap-1" aria-hidden="true">
              <span className="dot-pulse h-1.5 w-1.5 rounded-full bg-brass" />
              <span className="dot-pulse h-1.5 w-1.5 rounded-full bg-brass [animation-delay:150ms]" />
              <span className="dot-pulse h-1.5 w-1.5 rounded-full bg-brass [animation-delay:300ms]" />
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

      {phase === 'timeout' ? (
        <form
          className="border-t border-navy/5 px-4 py-3"
          onSubmit={async (event) => {
            event.preventDefault()
            if (!callbackConsent || busy.current) return
            busy.current = true
            try {
              const reply = await socketRef.current.requestCallback(callbackPhone, callbackTime, true)
              showReply(reply)
            } finally {
              busy.current = false
            }
          }}
        >
          <p className="text-sm text-deep">{t.waitExpired}</p>
          <button
            type="button"
            className="btn-brand mt-3 rounded-control px-3 py-2 text-sm font-semibold"
            onClick={async () => {
              if (busy.current) return
              busy.current = true
              try {
                const reply = await socketRef.current.resumeAi()
                if (reply.type === 'resumed') setPhase('chat')
                else showReply(reply)
              } finally {
                busy.current = false
              }
            }}
          >
            {t.continueAi}
          </button>
          <label className="mt-3 block text-sm text-deep">
            {t.callbackPhone}
            <input className="mt-1 w-full rounded-control border border-line px-3 py-2" value={callbackPhone} onChange={(event) => setCallbackPhone(event.target.value)} />
          </label>
          <label className="mt-2 block text-sm text-deep">
            {t.callbackTime}
            <input className="mt-1 w-full rounded-control border border-line px-3 py-2" value={callbackTime} onChange={(event) => setCallbackTime(event.target.value)} />
          </label>
          <label className="mt-2 flex items-start gap-2 text-sm text-deep">
            <input type="checkbox" checked={callbackConsent} onChange={(event) => setCallbackConsent(event.target.checked)} />
            {t.callbackConsent}
          </label>
          <button type="submit" className="btn-brand mt-3 rounded-control px-3 py-2 text-sm font-semibold" disabled={!callbackConsent}>
            {t.requestCallback}
          </button>
        </form>
      ) : null}
      {phase === 'chat' || phase === 'waiting' || phase === 'operator' ? (
        <form
          className="chat-compose"
          onSubmit={(event) => {
            event.preventDefault()
            sendText(draft)
          }}
        >
          {voiceNote ? <p className="px-1 pb-1 text-xs text-brass">{voiceNote}</p> : null}
          {voiceError ? <p className="px-1 pb-1 text-xs text-critical" role="alert">{voiceError}</p> : null}
          {listening ? <p className="px-1 pb-1 text-xs text-[#e8e4da]">{t.listening}</p> : null}
          <div className="chat-field">
            <label className="sr-only" htmlFor="orion-draft">{t.placeholder}</label>
            <textarea
              id="orion-draft"
              ref={inputRef}
              rows={1}
              maxLength={MESSAGE_MAX}
              value={draft}
              placeholder={t.placeholder}
              className="max-h-28 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-[#f8f7f2] outline-none placeholder:text-[#8993a1]"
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
              className={`chat-mic ${listening ? 'is-on' : ''}`}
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
          <div className="mt-1 flex items-center justify-between px-1 text-[11px] text-[#8993a1]">
            <span>{draft.length > 0 ? `${draft.length}/${MESSAGE_MAX} ${t.chars}` : ''}</span>
          </div>
          <div className="mt-1 flex items-center justify-between px-1">
            <button type="button" className="chat-chip" onClick={onTalkHuman} disabled={phase !== 'chat' || pending}>
              {t.talkHuman}
            </button>
            <button type="button" className="chat-end" onClick={() => setSheet('end')}>
              {t.endChat}
            </button>
          </div>
        </form>
      ) : null}

      {sheet === 'end' ? (
        <div className="absolute inset-0 grid place-items-end bg-deep/30 p-4 backdrop-blur-sm">
          <div className="glass-card w-full rounded-[22px] p-4" role="dialog" aria-modal="true" aria-labelledby="end-title">
            <h3 id="end-title" className="text-deep font-display text-base font-semibold">{t.endTitle}</h3>
            <p className="mt-1 text-sm text-ink">{t.endBody}</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="rounded-control px-3 py-2 text-sm text-navy hover:bg-surface" onClick={() => setSheet(null)}>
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
            ? 'chat-bubble chat-mine rounded-[18px] rounded-br-md bg-slate px-3 py-2 text-sm leading-6 text-white'
            : `chat-bubble glass-bubble rounded-[18px] rounded-bl-md px-3 py-2 text-sm leading-6 ${operator ? 'border-s-2 border-brass' : ''}`
        }
      >
        {mine ? <p className="whitespace-pre-wrap">{message.text}</p> : <ChatText text={message.text} />}
        {message.claimsChecked ? (
          <p className="mt-1 text-[11px] chat-claims">{message.claimsChecked} {t.claims}</p>
        ) : null}
        {message.offerEscalation ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="rounded-full border border-navy/15 bg-white/80 px-2.5 py-1.5 text-xs font-medium text-navy transition hover:-translate-y-px hover:border-brass disabled:opacity-40 dark:bg-white/10" onClick={onTalkHuman} disabled={!actionsEnabled}>
              {t.talkPerson}
            </button>
            <button type="button" className="rounded-control px-2.5 py-1.5 text-xs font-semibold text-brass-ink hover:bg-white/70 dark:text-alabaster dark:hover:bg-white/10 disabled:opacity-40" onClick={onNoThanks} disabled={!actionsEnabled}>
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
            className="chat-score"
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
