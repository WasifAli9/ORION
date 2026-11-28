const KEY = 'orion.chat.session'

export function loadSession(ttlMs) {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!data?.lastActiveAt || Date.now() - data.lastActiveAt > ttlMs) {
      sessionStorage.removeItem(KEY)
      return null
    }
    return data
  } catch {
    sessionStorage.removeItem(KEY)
    return null
  }
}

export function saveSession(data) {
  sessionStorage.setItem(KEY, JSON.stringify({ ...data, lastActiveAt: Date.now() }))
}

export function clearSession() {
  sessionStorage.removeItem(KEY)
}
