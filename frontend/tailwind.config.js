/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: 'rgb(var(--c-navy) / <alpha-value>)',
        deep: 'rgb(var(--c-deep) / <alpha-value>)',
        slate: 'rgb(var(--c-slate) / <alpha-value>)',
        brass: 'rgb(var(--c-brass) / <alpha-value>)',
        'brass-ink': 'rgb(var(--c-brass-ink) / <alpha-value>)',
        alabaster: 'rgb(var(--c-alabaster) / <alpha-value>)',
        paper: 'rgb(var(--c-paper) / <alpha-value>)',
        ink: 'rgb(var(--c-ink) / <alpha-value>)',
        muted: 'rgb(var(--c-muted) / <alpha-value>)',
        line: 'rgb(var(--c-line) / <alpha-value>)',
        surface: 'rgb(var(--c-surface) / <alpha-value>)',
        success: '#2E8B75',
        warning: '#F2B84B',
        critical: '#D94F4F',
        info: '#3378B3',
        /* Landing semantic aliases (resolved under .page-shell) */
        'land-navy': 'var(--land-navy)',
        'land-midnight': 'var(--land-midnight)',
        'land-slate': 'var(--land-slate)',
        'land-brass': 'var(--land-brass)',
        'land-alabaster': 'var(--land-alabaster)',
        'land-text': 'var(--land-text)',
        'land-muted': 'var(--land-muted)',
      },
      fontFamily: {
        sans: ['Inter', 'Noto Naskh Arabic', 'system-ui', 'sans-serif'],
        display: ['Poppins', 'Inter', 'Noto Nastaliq Urdu', 'Noto Naskh Arabic', 'sans-serif'],
        urdu: ['Noto Nastaliq Urdu', 'Noto Naskh Arabic', 'Inter', 'sans-serif'],
      },
      borderRadius: {
        control: '11px',
        card: '12px',
        land: 'var(--land-radius-card, 18px)',
      },
      boxShadow: {
        panel: '0 24px 60px rgba(17, 28, 45, 0.16)',
        soft: '0 10px 28px rgba(23, 38, 61, 0.08)',
        land: 'var(--land-card-shadow, 0 18px 44px rgba(16, 27, 43, 0.1))',
      },
      transitionTimingFunction: {
        land: 'var(--land-ease, cubic-bezier(0.22, 1, 0.36, 1))',
      },
    },
  },
  plugins: [],
}
