import { useEffect, useMemo, useRef, useState } from 'react'
import { connectChat } from '../chatSocket'
import { newId } from '../id'
import { ChatText } from '../chatText'
import { MESSAGE_MAX, RECONNECT_LIMIT, SESSION_TTL_MS } from '../config'
import { copy } from '../i18n'
import { clearSession, loadSession, saveSession } from '../session'
import { IconChevronDown, IconClose, IconCollapse, IconExpand, IconInfo, IconMic, IconSend } from './Icons'

function uid() {
  return newId()
}

function nowStamp() {
  return Date.now()
}

function greetingMessage(text) {
  return { id: 'greeting', role: 'ai', text, animate: false, at: nowStamp(), stream: false }
}

function formatTime(at, locale) {
  if (!at) return ''
  try {
    return new Date(at).toLocaleTimeString(locale === 'ur' ? 'ur-PK' : 'en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export default function ChatWidget({ locale, onLocale, open, onOpenChange, presentation }) {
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
  const [disclosureOpen, setDisclosureOpen] = useState(false)
  const [showJump, setShowJump] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const panelRef = useRef(null)
  const threadRef = useRef(null)
  const bottomRef = useRef(null)
  const inputRef = useRef(null)
  const recognitionRef = useRef(null)
  const stickToBottom = useRef(true)
  const sessionId = useRef(stored?.live ? stored.id : uid())
  const [serverId, setServerId] = useState(stored?.live ? stored.id : '')
  const [chatKey, setChatKey] = useState(0)
  const busy = useRef(false)
  const socketRef = useRef(null)

  const hasUserMessage = messages.some((message) => message.role === 'customer')
  const showQuickReplies = phase === 'chat' && !pending && !hasUserMessage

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
    if (!node || !stickToBottom.current) return
    const reduce = prefersReducedMotion()
    node.scrollTo({ top: node.scrollHeight, behavior: reduce ? 'auto' : 'smooth' })
  }, [messages, pending, open, sheet])

  useEffect(() => {
    if (!open) {
      setExpanded(false)
      return undefined
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    inputRef.current?.focus()
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const root = document.documentElement
    const vv = window.visualViewport

    function syncViewport() {
      const height = vv?.height ?? window.innerHeight
      const offset = vv?.offsetTop ?? 0
      root.style.setProperty('--chat-vv-height', `${Math.round(height)}px`)
      root.style.setProperty('--chat-vv-offset', `${Math.round(offset)}px`)
      const node = threadRef.current
      if (node && stickToBottom.current) {
        node.scrollTop = node.scrollHeight
      }
    }

    syncViewport()
    vv?.addEventListener('resize', syncViewport)
    vv?.addEventListener('scroll', syncViewport)
    window.addEventListener('orientationchange', syncViewport)
    return () => {
      vv?.removeEventListener('resize', syncViewport)
      vv?.removeEventListener('scroll', syncViewport)
      window.removeEventListener('orientationchange', syncViewport)
      root.style.removeProperty('--chat-vv-height')
      root.style.removeProperty('--chat-vv-offset')
    }
  }, [open])

  useEffect(() => {
    function onKey(event) {
      if (event.key !== 'Escape' || !open) return
      if (sheet) {
        setSheet(null)
        return
      }
      if (expanded) {
        setExpanded(false)
        return
      }
      onOpenChange(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, sheet, expanded, onOpenChange])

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
        if (event.type === 'typing') {
          setPending(true)
          setWaitKind((current) => current || 'ai')
        } else if (event.type === 'operator_joined') {
          push({ id: uid(), role: 'system', text: t.joined })
          setPhase('operator')
          setPending(false)
          setWaitKind(null)
        } else if (event.type === 'operator_message') {
          push({ id: uid(), role: 'operator', text: event.text })
          setPhase('operator')
          setPending(false)
          setWaitKind(null)
        } else if (event.type === 'operator_left') {
          push({ id: uid(), role: 'system', text: t.left })
          setPhase((current) => (current === 'done' || current === 'rating' ? current : 'chat'))
        } else if (event.type === 'partial') {
          setPending(true)
          const draft = { id: 'streaming', role: 'ai', text: event.text }
          setMessages((current) => [...current.filter((m) => m.id !== 'streaming'), draft])
        } else if (event.type === 'wait_expired') {
          setPhase('timeout')
          setPending(false)
          setWaitKind(null)
        } else if (event.type === 'closed') {
          setPhase((current) => (current === 'done' ? current : 'rating'))
          setPending(false)
          setWaitKind(null)
        }
      },
    })
    socketRef.current = conn
    return () => conn.close()
  }, [chatKey])

  function push(message) {
    setMessages((current) => [
      ...current,
      {
        animate: true,
        at: nowStamp(),
        stream: message.role === 'ai',
        ...message,
      },
    ])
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
        stream: !prefersReducedMotion(),
      })
      setPhase((current) => (current === 'waiting' ? 'chat' : current))
      return
    }
    if (event.type === 'escalated') {
      push({ id: uid(), role: 'system', text: t.waiting, stream: false })
      setPhase('waiting')
      return
    }
    if (event.type === 'received' || event.type === 'resumed' || event.type === 'closed') return
    if (event.type === 'callback_saved') {
      push({ id: uid(), role: 'system', text: t.callbackSaved, stream: false })
      return
    }
    push({ id: uid(), role: 'system', text: event.message || t.serverError, stream: false })
  }

  async function sendText(raw) {
    const text = raw.trim()
    if (!text || text.length > MESSAGE_MAX || busy.current || phase === 'rating' || phase === 'done' || phase === 'timeout') return
    busy.current = true
    stickToBottom.current = true
    setShowJump(false)
    setPending(true)
    setWaitKind(phase === 'chat' ? 'ai' : 'human')
    push({ id: uid(), role: 'customer', text, stream: false })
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
    stickToBottom.current = true
    setShowJump(false)
    setPending(true)
    setWaitKind('human')
    push({ id: uid(), role: 'customer', text: t.talkHuman, stream: false })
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
    setDisclosureOpen(false)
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

  function onThreadScroll() {
    const node = threadRef.current
    if (!node) return
    const distance = node.scrollHeight - node.scrollTop - node.clientHeight
    const nearBottom = distance < 72
    stickToBottom.current = nearBottom
    setShowJump(!nearBottom)
  }

  function jumpToLatest() {
    const node = threadRef.current
    if (!node) return
    stickToBottom.current = true
    setShowJump(false)
    node.scrollTo({
      top: node.scrollHeight,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
  }

  const statusLabel = connection === 'ready' ? t.ready : connection === 'offline' ? t.offline : t.reconnecting
  const statusTone = connection === 'ready' ? 'is-ready' : connection === 'offline' ? 'is-offline' : 'is-wait'
  const subtitle =
    connection === 'ready'
      ? t.widgetOnline
      : `${statusLabel}${connection === 'reconnecting' ? ` · ${t.attempt} ${attempt} ${t.of} ${RECONNECT_LIMIT}` : ''}`

  const quickReplies = [
    { key: 'account', label: t.chipAccount, onClick: () => sendText(t.chipAccount) },
    { key: 'cards', label: t.chipCards, onClick: () => sendText(t.chipCards) },
    { key: 'branches', label: t.chipBranches, onClick: () => sendText(t.chipBranches) },
    { key: 'human', label: t.chipHuman, onClick: onTalkHuman },
  ]

  if (!open) {
    return (
      <button
        type="button"
        className="logo-launch"
        onClick={() => onOpenChange(true)}
        aria-label={t.openChat}
        title={t.openChat}
      >
        <img src="/logo.webp" alt="" className="logo-launch-mark" />
      </button>
    )
  }

  return (
    <section
      ref={panelRef}
      dir={t.dir}
      lang={locale}
      className={`chat-panel panel-in${expanded ? ' is-expanded' : ''}`}
      data-testid="chat-panel"
      aria-label={t.widgetTitle}
    >
      <header className="chat-head">
        <img src="/logo.webp" alt="" className="chat-mark" />
        <div className="chat-head-copy min-w-0 flex-1">
          <h2 className="chat-head-title">{t.widgetTitle}</h2>
          <p className="chat-head-status">
            <span className={`chat-status-dot ${statusTone}`} aria-hidden="true" />
            <span>{subtitle}</span>
          </p>
        </div>
        <div className="chat-head-tools">
          <div className="chat-lang-switch" role="group" aria-label={t.language}>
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
          </div>
          <button
            type="button"
            className="icon-btn chat-icon-btn chat-expand-btn"
            onClick={() => setExpanded((value) => !value)}
            aria-label={expanded ? t.collapseChat : t.expandChat}
            aria-pressed={expanded}
            title={expanded ? t.collapseChat : t.expandChat}
          >
            {expanded ? <IconCollapse /> : <IconExpand />}
          </button>
          <button type="button" className="icon-btn chat-icon-btn" onClick={() => onOpenChange(false)} aria-label={t.close}>
            <IconClose />
          </button>
        </div>
      </header>

      <div className="chat-disclosure">
        <button
          type="button"
          className={`chat-disclosure-toggle${disclosureOpen ? ' is-open' : ''}`}
          aria-expanded={disclosureOpen}
          onClick={() => setDisclosureOpen((openNote) => !openNote)}
        >
          <IconInfo className="h-4 w-4" />
          <span className="chat-disclosure-summary">{disclosureOpen ? t.disclosureLess : t.disclosureToggle}</span>
        </button>
        {disclosureOpen ? <p className="chat-disclosure-body">{t.disclosure}</p> : null}
      </div>

      {presentation ? <p className="chat-banner is-warn">{t.presentation}</p> : null}
      {connection !== 'ready' ? (
        <p className="chat-banner is-warn" role="status">
          {connection === 'offline'
            ? t.offline
            : `${t.reconnecting}. ${t.attempt} ${attempt} ${t.of} ${RECONNECT_LIMIT}.`}
        </p>
      ) : null}

      <div className="chat-thread-wrap">
        <div
          ref={threadRef}
          className="chat-thread"
          aria-live="polite"
          onScroll={onThreadScroll}
        >
          {messages.map((message, index) => {
            const prev = messages[index - 1]
            const showAvatar = !['customer', 'system'].includes(message.role) && (!prev || prev.role !== message.role)
            return (
              <Message
                key={message.id}
                message={message}
                t={t}
                locale={locale}
                presentation={presentation}
                showAvatar={showAvatar}
                actionsEnabled={phase === 'chat' && !pending}
                onTalkHuman={onTalkHuman}
                onNoThanks={onNoThanks}
              />
            )
          })}

          {showQuickReplies ? (
            <div className="chat-quick">
              {quickReplies.map((chip) => (
                <button key={chip.key} type="button" className="chat-quick-chip" onClick={chip.onClick}>
                  {chip.label}
                </button>
              ))}
            </div>
          ) : null}

          {pending && messages.at(-1)?.id !== 'streaming' ? (
            <div className="chat-typing is-active" role="status" aria-live="polite" data-testid="chat-typing">
              <span className="chat-avatar" aria-hidden="true">
                <img src="/logo.webp" alt="" />
              </span>
              <p className="chat-bubble is-ai is-typing">
                <span className="chat-typing-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span>{waitKind === 'human' ? t.waiting : t.preparing}</span>
              </p>
            </div>
          ) : null}
          <div ref={bottomRef} />
        </div>

        {showJump ? (
          <button type="button" className="chat-jump" onClick={jumpToLatest}>
            <IconChevronDown />
            {t.scrollLatest}
          </button>
        ) : null}
      </div>

      {phase === 'rating' ? <RatingBar t={t} onRate={finish} onSkip={() => finish(null)} /> : null}
      {phase === 'done' ? (
        <div className="chat-footer-block">
          <p className="chat-footer-copy">{rating ? t.thanks : t.skipped}</p>
          <button type="button" className="chat-primary-btn" onClick={startNew}>
            {t.newChat}
          </button>
        </div>
      ) : null}

      {phase === 'timeout' ? (
        <form
          className="chat-footer-block"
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
          <p className="chat-footer-copy">{t.waitExpired}</p>
          <button
            type="button"
            className="chat-primary-btn"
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
          <label className="chat-field-label">
            {t.callbackPhone}
            <input className="chat-text-input" value={callbackPhone} onChange={(event) => setCallbackPhone(event.target.value)} />
          </label>
          <label className="chat-field-label">
            {t.callbackTime}
            <input className="chat-text-input" value={callbackTime} onChange={(event) => setCallbackTime(event.target.value)} />
          </label>
          <label className="chat-check-label">
            <input type="checkbox" checked={callbackConsent} onChange={(event) => setCallbackConsent(event.target.checked)} />
            {t.callbackConsent}
          </label>
          <button type="submit" className="chat-primary-btn" disabled={!callbackConsent}>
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
          {voiceNote ? <p className="chat-compose-note is-ok">{voiceNote}</p> : null}
          {voiceError ? (
            <p className="chat-compose-note is-bad" role="alert">
              {voiceError}
            </p>
          ) : null}
          {listening ? <p className="chat-compose-note is-mic">{t.listening}</p> : null}
          <div className="chat-field">
            <label className="sr-only" htmlFor="orion-draft">
              {t.placeholder}
            </label>
            <textarea
              id="orion-draft"
              ref={inputRef}
              rows={1}
              maxLength={MESSAGE_MAX}
              value={draft}
              placeholder={t.placeholder}
              className="chat-draft"
              enterKeyHint="send"
              onFocus={() => {
                window.requestAnimationFrame(() => {
                  const node = threadRef.current
                  if (node && stickToBottom.current) node.scrollTop = node.scrollHeight
                  inputRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
                })
              }}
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
              className={`chat-mic${listening ? ' is-on' : ''}`}
              aria-label={t.mic}
              aria-pressed={listening}
              onClick={listening ? stopVoice : startVoice}
            >
              <IconMic />
            </button>
            <button
              type="submit"
              className={`chat-send${draft.trim().length === 0 || pending ? ' is-muted' : ''}`}
              aria-label={t.send}
              disabled={pending || draft.trim().length === 0}
            >
              <IconSend />
            </button>
          </div>
          <div className="chat-compose-meta">
            <span>{draft.length > 0 ? `${draft.length}/${MESSAGE_MAX} ${t.chars}` : ''}</span>
          </div>
          <div className="chat-compose-actions">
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
        <div className="chat-sheet">
          <div className="chat-sheet-card" role="dialog" aria-modal="true" aria-labelledby="end-title">
            <h3 id="end-title">{t.endTitle}</h3>
            <p>{t.endBody}</p>
            <div className="chat-sheet-actions">
              <button type="button" className="chat-sheet-keep" onClick={() => setSheet(null)}>
                {t.keepChatting}
              </button>
              <button
                type="button"
                className="chat-sheet-confirm"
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

function Message({ message, t, locale, presentation, showAvatar, actionsEnabled, onTalkHuman, onNoThanks }) {
  if (message.role === 'system') {
    return <p className={`chat-system${message.animate ? ' rise' : ''}`}>{message.text}</p>
  }

  const mine = message.role === 'customer'
  const operator = message.role === 'operator'
  const label = mine ? t.you : operator ? t.operator : t.agent
  const time = formatTime(message.at, locale)

  return (
    <article className={`chat-msg${mine ? ' is-mine' : ' is-theirs'}${message.animate ? ' rise' : ''}`}>
      {!mine && showAvatar ? (
        <span className="chat-avatar" aria-hidden="true">
          <img src="/logo.webp" alt="" />
        </span>
      ) : (
        <span className="chat-avatar-spacer" aria-hidden="true" />
      )}
      <div className="chat-msg-body">
        <div className="chat-msg-meta">
          <span>{label}</span>
          {time ? <time dateTime={new Date(message.at).toISOString()}>{time}</time> : null}
        </div>
        <div className={`chat-bubble${mine ? ' is-user' : operator ? ' is-operator' : ' is-ai'}`}>
          {mine ? (
            <p className="chat-plain">{message.text}</p>
          ) : (
            <StreamedBody text={message.text} stream={Boolean(message.stream && message.animate)} />
          )}
          {message.claimsChecked ? (
            <p className="chat-claims">
              {message.claimsChecked} {t.claims}
            </p>
          ) : null}
          {message.offerEscalation ? (
            <div className="chat-escalate">
              <button type="button" className="chat-escalate-yes" onClick={onTalkHuman} disabled={!actionsEnabled}>
                {t.talkPerson}
              </button>
              <button type="button" className="chat-escalate-no" onClick={onNoThanks} disabled={!actionsEnabled}>
                {t.noThanks}
              </button>
            </div>
          ) : null}
        </div>
        {presentation && mine ? (
          <p className="chat-presentation-meta">
            {t.intent}: {message.intent} · {t.sentiment}: {t[message.sentiment] ?? message.sentiment}
          </p>
        ) : null}
      </div>
    </article>
  )
}

function StreamedBody({ text, stream }) {
  const words = useMemo(() => String(text || '').trim().split(/\s+/).filter(Boolean), [text])
  const [count, setCount] = useState(stream ? 0 : words.length)
  const reduce = prefersReducedMotion()

  useEffect(() => {
    if (!stream || reduce) {
      setCount(words.length)
      return undefined
    }
    setCount(0)
    let index = 0
    const id = window.setInterval(() => {
      index += 1
      setCount(index)
      if (index >= words.length) window.clearInterval(id)
    }, 28)
    return () => window.clearInterval(id)
  }, [stream, reduce, words])

  if (!stream || reduce || count >= words.length) {
    return <ChatText text={text} />
  }

  return (
    <p className="chat-plain">
      {words.slice(0, count).join(' ')}
      <span className="chat-stream-caret" aria-hidden="true" />
    </p>
  )
}

function RatingBar({ t, onRate, onSkip }) {
  return (
    <div className="chat-footer-block">
      <p className="chat-footer-copy is-strong">{t.rateTitle}</p>
      <p className="chat-footer-copy">{t.rateOptional}</p>
      <div className="chat-score-row">
        {[1, 2, 3, 4, 5].map((score) => (
          <button key={score} type="button" className="chat-score" onClick={() => onRate(score)}>
            {score}
          </button>
        ))}
      </div>
      <button type="button" className="chat-end" onClick={onSkip}>
        {t.skip}
      </button>
    </div>
  )
}
