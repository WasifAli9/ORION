import { IconMoon, IconSun } from './Icons'

export default function ThemeButton({ mode, resolved, onTheme, t }) {
  const next = resolved === 'dark' ? 'light' : 'dark'
  const current = mode === 'system' ? t.themeSystem : resolved === 'dark' ? t.themeDark : t.themeLight

  return (
    <button
      type="button"
      className="icon-btn"
      data-testid="theme-toggle"
      aria-label={`${t.theme}: ${current}`}
      onClick={() => onTheme(next)}
    >
      {resolved === 'dark' ? <IconSun /> : <IconMoon />}
    </button>
  )
}
