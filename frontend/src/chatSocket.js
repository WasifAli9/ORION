import { CHAT_WS_URL, RECONNECT_LIMIT } from './config'

function socketUrl(conversationId) {
  if (!conversationId) return CHAT_WS_URL
  const join = CHAT_WS_URL.includes('?') ? '&' : '?'
  return `${CHAT_WS_URL}${join}conversation_id=${encodeURIComponent(conversationId)}`
}

export function connectChat({ conversationId, onStatus, onSession, onEvent }) {
  let socket = null
  let attempt = 0
  let stopped = false
  let timer = 0
  let currentId = conversationId || ''
  const waiters = []

  function settle(event) {
    const waiter = waiters[0]
    if (!waiter) return
    if (event.type === 'ack' && event.client_id === waiter.clientId) return
    if (['answer', 'escalated', 'error', 'closed', 'received', 'resumed', 'callback_saved'].includes(event.type)) {
      waiters.shift()
      waiter.resolve(event)
    }
  }

  function failWaiters() {
    waiters.splice(0).forEach((waiter) => waiter.resolve({ type: 'error', message: '' }))
  }

  function open() {
    if (stopped) return
    const next = new WebSocket(socketUrl(currentId))
    socket = next
    next.onmessage = (event) => {
      if (stopped) return
      const message = JSON.parse(event.data)
      if (message.type === 'session' && message.conversation_id) {
        currentId = message.conversation_id
        attempt = 0
        onStatus('ready', 0)
        onSession(currentId)
      }
      if (onEvent) onEvent(message)
      settle(message)
    }
    next.onclose = () => {
      if (socket === next) socket = null
      if (stopped) return
      failWaiters()
      attempt += 1
      const delay = Math.min(2000, 400 * attempt)
      if (attempt > RECONNECT_LIMIT) {
        onStatus('offline', attempt)
      } else {
        onStatus('reconnecting', attempt)
      }
      timer = window.setTimeout(open, delay)
    }
  }

  function send(payload) {
    return new Promise((resolve) => {
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        resolve({ type: 'error', message: '' })
        return
      }
      waiters.push({ clientId: payload.client_id, resolve })
      socket.send(JSON.stringify(payload))
    })
  }

  open()

  return {
    sendMessage(text, locale) {
      return send({ type: 'message', client_id: crypto.randomUUID(), text, locale })
    },
    requestHuman() {
      return send({ type: 'human_request', client_id: crypto.randomUUID() })
    },
    resumeAi() {
      return send({ type: 'resume_ai', client_id: crypto.randomUUID() })
    },
    requestCallback(phone, preferredTime, consent) {
      return send({ type: 'callback', client_id: crypto.randomUUID(), phone, preferred_time: preferredTime, consent })
    },
    end() {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'end' }))
      }
    },
    close() {
      stopped = true
      window.clearTimeout(timer)
      failWaiters()
      socket?.close()
    },
  }
}
