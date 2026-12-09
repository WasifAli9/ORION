export const business = {
  id: 'orion',
  name: 'ORION',
  short: 'ORION',
  phoneDisplay: '042 111 000 777',
  phoneTel: '+9242111000777',
}

export const CHAT_WS_URL = import.meta.env.VITE_ORION_WS || 'ws://localhost:8000/ws/chat'
export const API_URL = import.meta.env.VITE_ORION_API || 'http://localhost:8000'

export const MESSAGE_MAX = 1000
export const SESSION_TTL_MS = 30 * 60 * 1000
export const RECONNECT_LIMIT = 5
