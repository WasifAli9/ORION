/** Cases waiting for a staff member to take them. */
export function needsAccept(item) {
  return Boolean(item) && !item.owner_email && ['pending', 'callback_scheduled'].includes(item.status)
}

/**
 * Owned cases that are still open (accepted / in progress / callback).
 * Includes handoffs returned to AI — Escalations still needs these for Resolve.
 */
export function withStaff(item) {
  return Boolean(item) && Boolean(item.owner_email) && ['accepted', 'in_progress', 'callback_scheduled'].includes(item.status)
}

/** Owned case where a person is actively in the customer chat. */
export function isLiveHandoff(item) {
  return withStaff(item) && item.phase === 'operator'
}

/**
 * Action required on Dashboard / Live: waiting to accept, or live operator chat.
 * Does not include accepted cases already returned to AI (phase ai).
 */
export function actionRequired(item) {
  return needsAccept(item) || isLiveHandoff(item)
}

/** Inbox rows for Live chat for this staff email. */
export function inLiveQueue(item, email) {
  if (!item) return false
  if (needsAccept(item)) return true
  if (!isLiveHandoff(item)) return false
  if (!email) return true
  return String(item.owner_email).toLowerCase() === String(email).toLowerCase()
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
  if (isLiveHandoff(item)) return 'with_staff'
  if (withStaff(item)) return 'with_staff'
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
