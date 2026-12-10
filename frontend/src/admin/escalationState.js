/** Cases waiting for a staff member to take them. */
export function needsAccept(item) {
  return Boolean(item) && !item.owner_email && ['pending', 'callback_scheduled'].includes(item.status)
}

/** Open cases already owned by someone and in live handoff. */
export function withStaff(item) {
  return Boolean(item) && Boolean(item.owner_email) && ['accepted', 'in_progress', 'callback_scheduled'].includes(item.status)
}

export function isClosed(item) {
  return Boolean(item) && ['resolved', 'cancelled', 'unreachable'].includes(item.status)
}

/**
 * One label key for staff UI: needs_accept | with_staff | waiting | closed | unknown
 * Copy keys live in admin copy under the same names.
 */
export function caseStage(item) {
  if (!item) return 'unknown'
  if (needsAccept(item)) return 'needs_accept'
  if (isClosed(item)) return 'closed'
  if (withStaff(item) || item.phase === 'operator') return 'with_staff'
  if (item.phase === 'waiting' || item.status === 'pending') return 'waiting'
  return item.status || 'unknown'
}

export function stageTone(stage) {
  if (stage === 'needs_accept') return 'critical'
  if (stage === 'with_staff') return 'info'
  if (stage === 'waiting') return 'warning'
  if (stage === 'closed') return 'success'
  return 'warning'
}
