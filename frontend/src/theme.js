const THEME_KEY = 'orion.theme'

export function readTheme() {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored
  } catch {
    /* Storage can be blocked. The page still follows the system setting. */
  }
  return 'system'
}

export function systemIsDark() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function resolveDark(mode) {
  if (mode === 'dark') return true
  if (mode === 'light') return false
  return systemIsDark()
}

export function applyTheme(mode) {
  document.documentElement.classList.toggle('dark', resolveDark(mode))
}

export function storeTheme(mode) {
  try {
    localStorage.setItem(THEME_KEY, mode)
  } catch {
    /* The choice still applies for this visit. */
  }
}
