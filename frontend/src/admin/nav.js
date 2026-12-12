export const NAV_ITEMS = [
  { to: '/admin', end: true, id: 'dashboard', roles: ['operator', 'administrator'], section: 'operations' },
  { to: '/admin/escalations', id: 'escalations', roles: ['operator', 'administrator'], section: 'operations' },
  { to: '/admin/live', id: 'live', roles: ['operator', 'administrator'], section: 'operations' },
  { to: '/admin/sessions', id: 'sessions', roles: ['operator', 'administrator'], section: 'operations' },
  { to: '/admin/logs', id: 'logs', roles: ['operator', 'administrator'], section: 'operations' },
  { to: '/admin/telephony', id: 'telephony', roles: ['operator', 'administrator'], section: 'operations' },
  { to: '/admin/knowledge', id: 'knowledge', roles: ['administrator'], section: 'knowledge' },
  { to: '/admin/analytics', id: 'analytics', roles: ['administrator'], section: 'insights' },
  { to: '/admin/team', id: 'team', roles: ['administrator'], section: 'team' },
  { to: '/admin/evaluation', id: 'evaluation', roles: ['administrator'], section: 'evaluation' },
  { to: '/admin/scorecards', id: 'scorecards', roles: ['administrator'], section: 'evaluation' },
  { to: '/admin/confidence', id: 'confidence', roles: ['administrator'], section: 'evaluation' },
  { to: '/admin/settings', id: 'settings', roles: ['administrator'], section: 'footer' },
]

export const NAV_SECTIONS = [
  { id: 'operations', labelKey: 'navSectionOperations' },
  { id: 'knowledge', labelKey: 'navSectionKnowledge' },
  { id: 'insights', labelKey: 'navSectionInsights' },
  { id: 'team', labelKey: 'navSectionTeam' },
  { id: 'evaluation', labelKey: 'navSectionEvaluation' },
]

export function canAccess(role, pathname) {
  const path = pathname.replace(/\/$/, '') || '/'
  const item = NAV_ITEMS.find((entry) => (entry.end ? path === entry.to : path === entry.to))
  return Boolean(item && item.roles.includes(role))
}

export function navLabelKey(id) {
  return `nav${id[0].toUpperCase()}${id.slice(1)}`
}
