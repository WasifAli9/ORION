export const NAV_ITEMS = [
  { to: '/admin', end: true, id: 'dashboard', roles: ['operator', 'administrator', 'evaluator'] },
  { to: '/admin/telephony', id: 'telephony', roles: ['operator', 'administrator'] },
  { to: '/admin/logs', id: 'logs', roles: ['operator', 'administrator', 'evaluator'] },
  { to: '/admin/escalations', id: 'escalations', roles: ['operator', 'administrator'] },
  { to: '/admin/live', id: 'live', roles: ['operator', 'administrator'] },
  { to: '/admin/knowledge', id: 'knowledge', roles: ['administrator'] },
  { to: '/admin/analytics', id: 'analytics', roles: ['administrator'] },
  { to: '/admin/settings', id: 'settings', roles: ['administrator'] },
  { to: '/admin/evaluation', id: 'evaluation', roles: ['evaluator'] },
  { to: '/admin/scorecards', id: 'scorecards', roles: ['evaluator'] },
  { to: '/admin/confidence', id: 'confidence', roles: ['evaluator'] },
]

export function canAccess(role, pathname) {
  const path = pathname.replace(/\/$/, '') || '/'
  const item = NAV_ITEMS.find((entry) => (entry.end ? path === entry.to : path === entry.to))
  return Boolean(item && item.roles.includes(role))
}
