import { createContext, useContext } from 'react'
import { copy } from '../i18n'

export const PortalContext = createContext(null)

export function usePortal() {
  const value = useContext(PortalContext)
  if (!value) throw new Error('Portal context is missing')
  return value
}

export function useAdminCopy() {
  const { locale } = usePortal()
  return copy[locale].admin
}

export function localize(value, locale) {
  if (!value) return ''
  if (typeof value === 'string') return value
  return value[locale] || value.en || ''
}

export function fill(template, values) {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll(`{${key}}`, String(value)),
    template,
  )
}

export function percent(part, whole) {
  if (!whole) return '0%'
  return `${Math.round((part / whole) * 100)}%`
}

export function formatDuration(totalSeconds) {
  const seconds = Math.max(0, totalSeconds)
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return `${minutes}:${String(rest).padStart(2, '0')}`
}

/** Axis, legend, and series colors that stay readable in light and dark admin themes. */
export function useChartTheme() {
  const { resolved } = usePortal()
  const dark = resolved === 'dark'
  return {
    dark,
    tick: dark ? '#C5CBD4' : '#30445B',
    ink: dark ? '#F8F7F2' : '#17263D',
    muted: dark ? '#C5CBD4' : '#5C6B7A',
    grid: dark ? 'rgba(232, 228, 218, 0.14)' : 'rgba(23, 38, 61, 0.12)',
    line: dark ? '#9EC5E8' : '#17263D',
    legend: dark ? '#F8F7F2' : '#17263D',
    palette: dark
      ? ['#9EC5E8', '#5BA3D9', '#5DBAA0', '#D4BC84', '#C9A45C', '#A8B4C4', '#F0A0A0', '#7BA3C9']
      : ['#17263D', '#3378B3', '#2E8B75', '#B49A66', '#6E5428', '#30445B', '#D94F4F', '#7BA3C9'],
    outcomes: dark
      ? {
          unknown: '#A8B4C4',
          small_talk: '#D4BC84',
          fixed: '#5DBAA0',
          escalate: '#5BA3D9',
          cannot_confirm: '#F0A0A0',
          verified: '#C9A45C',
          customer_ended: '#9EC5E8',
          operator_ended: '#7BA3C9',
          inactive: '#B8AFA0',
        }
      : {
          unknown: '#30445B',
          small_talk: '#B49A66',
          fixed: '#2E8B75',
          escalate: '#3378B3',
          cannot_confirm: '#D94F4F',
          verified: '#6E5428',
          customer_ended: '#17263D',
          operator_ended: '#7BA3C9',
          inactive: '#8A8172',
        },
    stages: dark
      ? {
          ClassificationTime: '#A8B4C4',
          RetrievalTime: '#5BA3D9',
          GenerationTime: '#D4BC84',
          VerificationTime: '#5DBAA0',
          LLMTime: '#9EC5E8',
          AppTime: '#C9A45C',
        }
      : {
          ClassificationTime: '#30445B',
          RetrievalTime: '#3378B3',
          GenerationTime: '#B49A66',
          VerificationTime: '#2E8B75',
          LLMTime: '#17263D',
          AppTime: '#6E5428',
        },
  }
}
