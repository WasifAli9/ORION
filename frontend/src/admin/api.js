import { API_URL } from '../config'

function token() {
  try {
    const raw = sessionStorage.getItem('orion.staff.session')
    return raw ? JSON.parse(raw).token || '' : ''
  } catch {
    return ''
  }
}

export async function staffFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) }
  const isForm = typeof FormData !== 'undefined' && options.body instanceof FormData
  if (options.body && !isForm) headers['Content-Type'] = 'application/json'
  const auth = token()
  if (auth) headers.Authorization = `Bearer ${auth}`
  const response = await fetch(`${API_URL}${path}`, { ...options, headers })
  if (response.status === 401 && !path.endsWith('/login')) {
    sessionStorage.removeItem('orion.staff.session')
    if (!window.location.pathname.startsWith('/login')) window.location.assign('/login')
  }
  if (response.status === 204) {
    if (!response.ok) throw new Error('Request failed')
    return null
  }
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail = typeof body.detail === 'string' ? body.detail : 'Request failed'
    throw new Error(detail)
  }
  return body
}

export function staffUpload(path, formData) {
  return staffFetch(path, { method: 'POST', body: formData })
}

export function staffLogin(email, password) {
  return staffFetch('/api/staff/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function operatorSocketUrl() {
  const base = API_URL.replace(/^http/, 'ws')
  return `${base}/ws/operator?token=${encodeURIComponent(token())}`
}
