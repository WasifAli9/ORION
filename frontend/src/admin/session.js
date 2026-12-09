const SESSION_KEY = 'orion.staff.session'
const FAIL_KEY = 'orion.staff.fails'
const RESET_KEY = 'orion.staff.reset'
const PASS_KEY = 'orion.staff.passwords'
const EXTRA_KEY = 'orion.staff.extra'
const OFF_KEY = 'orion.staff.inactive'
const LOCK_MS = 15 * 60 * 1000
const LOCK_LIMIT = 5

export const TEMP_PASSWORD = 'reset-sample'

export const SAMPLE_STAFF = [
  {
    email: 'operator@sample.orion',
    password: 'sample-operator',
    role: 'operator',
    name: { en: 'Sample operator', ur: 'نمونہ آپریٹر' },
  },
  {
    email: 'admin@sample.orion',
    password: 'sample-admin',
    role: 'administrator',
    name: { en: 'Sample administrator', ur: 'نمونہ منتظم' },
  },
]

function readJson(key, fallback) {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key, value) {
  sessionStorage.setItem(key, JSON.stringify(value))
}

export function homeFor(role) {
  if (role === 'operator') return '/admin/escalations'
  return '/admin'
}

export function readSession() {
  const session = readJson(SESSION_KEY, null)
  if (!session?.email || !session?.token || !session?.role) return null
  return {
    email: session.email,
    role: session.role,
    name: session.name || session.email,
    token: session.token,
  }
}

export function saveStaffSession(session) {
  writeJson(SESSION_KEY, {
    email: session.email,
    role: session.role,
    name: session.name,
    token: session.token,
  })
}

export function signOut() {
  sessionStorage.removeItem(SESSION_KEY)
}

function failState() {
  return readJson(FAIL_KEY, { counts: {}, until: {} })
}

export function lockRemaining(email) {
  const until = failState().until?.[email] || 0
  if (!until || Date.now() >= until) return 0
  return until - Date.now()
}

export function isLocked(email) {
  return lockRemaining(email) > 0
}

function clearExpiredLock(email) {
  const state = failState()
  const until = state.until?.[email] || 0
  if (!until || Date.now() < until) return state
  const untilNext = { ...state.until }
  const counts = { ...state.counts }
  delete untilNext[email]
  delete counts[email]
  const next = { counts, until: untilNext }
  writeJson(FAIL_KEY, next)
  return next
}

function recordFailure(email) {
  const state = clearExpiredLock(email)
  const count = (state.counts?.[email] || 0) + 1
  const counts = { ...state.counts, [email]: count }
  const until = { ...state.until }
  if (count >= LOCK_LIMIT) until[email] = Date.now() + LOCK_MS
  writeJson(FAIL_KEY, { counts, until })
  return count >= LOCK_LIMIT ? 'locked' : 'invalid'
}

function clearFailures(email) {
  const state = failState()
  const counts = { ...state.counts }
  const until = { ...state.until }
  delete counts[email]
  delete until[email]
  writeJson(FAIL_KEY, { counts, until })
}

function extras() {
  return readJson(EXTRA_KEY, [])
}

function inactiveMap() {
  return readJson(OFF_KEY, {})
}

function passwordOverrides() {
  return readJson(PASS_KEY, {})
}

export function listStaff() {
  const inactive = inactiveMap()
  const sample = SAMPLE_STAFF.map((staff) => ({
    email: staff.email,
    role: staff.role,
    name: staff.name,
    active: inactive[staff.email] !== true,
    sample: true,
  }))
  const added = extras().map((staff) => ({
    email: staff.email,
    role: staff.role,
    name: staff.name,
    active: inactive[staff.email] !== true,
    sample: false,
  }))
  return [...sample, ...added]
}

export function staffName(staff, locale) {
  if (!staff?.name) return staff?.email || ''
  if (typeof staff.name === 'string') return staff.name
  return staff.name[locale] || staff.name.en
}

function accountByEmail(email) {
  const sample = SAMPLE_STAFF.find((staff) => staff.email === email)
  if (sample) return sample
  return extras().find((staff) => staff.email === email) || null
}

function passwordFor(email) {
  const overrides = passwordOverrides()
  if (overrides[email]) return overrides[email]
  return accountByEmail(email)?.password || ''
}

export function needsPasswordChange(email) {
  return Boolean(readJson(RESET_KEY, {})[email])
}

function writeSession(email) {
  const current = readJson(SESSION_KEY, null)
  const staff = directory().find((item) => item.email === email && item.active)
  if (!current?.token || current.email !== email || !staff) return
  writeJson(SESSION_KEY, { ...current, role: staff.role })
}

export function signIn(email, password) {
  const normalized = email.trim().toLowerCase()
  if (!normalized || !password) return { ok: false, reason: 'invalid' }
  if (isLocked(normalized)) return { ok: false, reason: 'locked' }
  const account = accountByEmail(normalized)
  const active = account && inactiveMap()[normalized] !== true
  if (!active || passwordFor(normalized) !== password) {
    return { ok: false, reason: recordFailure(normalized) }
  }
  clearFailures(normalized)
  if (needsPasswordChange(normalized)) return { ok: false, reason: 'change', email: normalized }
  writeSession(normalized)
  return { ok: true, session: readSession() }
}

export function completePasswordChange(email, nextPassword) {
  if (!nextPassword || nextPassword.length < 8) return { ok: false, reason: 'short' }
  if (nextPassword === TEMP_PASSWORD || nextPassword === passwordFor(email)) {
    return { ok: false, reason: 'reuse' }
  }
  const overrides = passwordOverrides()
  overrides[email] = nextPassword
  writeJson(PASS_KEY, overrides)
  const resets = readJson(RESET_KEY, {})
  delete resets[email]
  writeJson(RESET_KEY, resets)
  writeSession(email)
  return { ok: true }
}

export function markPasswordReset(email) {
  const overrides = passwordOverrides()
  overrides[email] = TEMP_PASSWORD
  writeJson(PASS_KEY, overrides)
  const resets = readJson(RESET_KEY, {})
  resets[email] = true
  writeJson(RESET_KEY, resets)
}

export function saveStaffAccount(draft) {
  const email = draft.email.trim().toLowerCase()
  const existing = listStaff().find((staff) => staff.email === email)
  if (!existing) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, reason: 'email' }
    if (!draft.password || draft.password.length < 8) return { ok: false, reason: 'short' }
    writeJson(EXTRA_KEY, [
      ...extras(),
      { email, role: draft.role, name: draft.name.trim(), password: draft.password },
    ])
    return { ok: true }
  }
  if (existing.sample) {
    const sample = SAMPLE_STAFF.find((staff) => staff.email === email)
    const roleOverrides = readJson('orion.staff.roles', {})
    if (sample && draft.role === sample.role) delete roleOverrides[email]
    else roleOverrides[email] = draft.role
    writeJson('orion.staff.roles', roleOverrides)
  } else {
    writeJson(
      EXTRA_KEY,
      extras().map((staff) =>
        staff.email === email ? { ...staff, role: draft.role, name: draft.name.trim() || staff.name } : staff,
      ),
    )
  }
  if (readSession()?.email === email) writeSession(email)
  return { ok: true }
}

export function staffRole(email, fallback) {
  const role = readJson('orion.staff.roles', {})[email] || fallback
  return role === 'evaluator' ? 'administrator' : role
}

export function setStaffActive(email, active) {
  const administrators = listStaff().filter((staff) => staffRole(staff.email, staff.role) === 'administrator' && staff.active)
  const target = listStaff().find((staff) => staff.email === email)
  const targetRole = staffRole(email, target?.role)
  if (!active && targetRole === 'administrator' && administrators.length < 2) {
    return { ok: false, reason: 'last-admin' }
  }
  const inactive = inactiveMap()
  if (active) delete inactive[email]
  else inactive[email] = true
  writeJson(OFF_KEY, inactive)
  if (!active && readSession()?.email === email) signOut()
  return { ok: true }
}

export function directory() {
  return listStaff().map((staff) => ({
    ...staff,
    role: staffRole(staff.email, staff.role),
  }))
}
