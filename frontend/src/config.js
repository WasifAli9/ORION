export const business = {
  id: 'orion',
  name: 'ORION',
  short: 'ORION',
  phoneDisplay: '042 111 000 777',
  phoneTel: '+9242111000777',
}

function sameOriginHttp() {
  if (!import.meta.env.PROD || typeof window === 'undefined') return 'http://localhost:8000'
  return window.location.origin
}

function sameOriginWs() {
  if (!import.meta.env.PROD || typeof window === 'undefined') return 'ws://localhost:8000/ws/chat'
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${window.location.host}/ws/chat`
}

export const CHAT_WS_URL = import.meta.env.VITE_ORION_WS || sameOriginWs()
export const API_URL = import.meta.env.VITE_ORION_API || sameOriginHttp()

export const MESSAGE_MAX = 1000
export const SESSION_TTL_MS = 30 * 60 * 1000
export const RECONNECT_LIMIT = 5
