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
