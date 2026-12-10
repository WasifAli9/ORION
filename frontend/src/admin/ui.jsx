import { forwardRef, useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { fill } from './portal'

export const IconButton = forwardRef(function IconButton(
  { icon: Icon, label, tone = 'default', className = '', type = 'button', ...props },
  ref,
) {
  const toneClass = tone === 'danger' ? 'is-danger' : tone === 'primary' ? 'is-primary' : ''
  return (
    <button
      ref={ref}
      type={type}
      className={`admin-icon-btn ${toneClass} ${className}`.trim()}
      title={label}
      aria-label={label}
      {...props}
    >
      <Icon size={16} strokeWidth={1.85} aria-hidden="true" />
    </button>
  )
})

export function SampleMark({ children }) {
  return <span className="sample-mark">{children}</span>
}

export function PageHeader({ title, body, children }) {
  return (
    <header className="admin-page-head admin-span">
      <div>
        <h1>{title}</h1>
        {body ? <p className="admin-muted">{body}</p> : null}
      </div>
      {children}
    </header>
  )
}

export function EmptyState({ title, body }) {
  return (
    <div className="admin-empty">
      <p className="admin-card-title">{title}</p>
      <p className="admin-muted">{body}</p>
    </div>
  )
}

function useDialog(onClose) {
  const boxRef = useRef(null)
  const focusRef = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const previous = document.activeElement
    focusRef.current?.focus()
    const onKey = (event) => {
      if (event.key === 'Escape') closeRef.current()
      if (event.key !== 'Tab') return
      const items = boxRef.current.querySelectorAll('a[href], button:enabled, input:enabled, select:enabled, textarea:enabled')
      const first = items[0]
      const last = items[items.length - 1]
      const outside = !boxRef.current.contains(document.activeElement)
      if (event.shiftKey && (outside || document.activeElement === first)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (outside || document.activeElement === last)) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [])
  return { boxRef, focusRef }
}

export function ConfirmDialog({ title, body, confirmLabel, cancelLabel, danger = false, onConfirm, onClose }) {
  const { boxRef, focusRef } = useDialog(onClose)

  return (
    <div className="admin-modal" role="presentation" onMouseDown={onClose}>
      <div
        ref={boxRef}
        className="admin-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id="confirm-title">{title}</h2>
        <p>{body}</p>
        <div className="admin-row admin-dialog-actions">
          <button type="button" className="admin-btn admin-btn-ghost" onClick={onClose}>
            {cancelLabel}
          </button>
          <button type="button" className={`admin-btn ${danger ? 'admin-btn-danger' : ''}`} ref={focusRef} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

export function Drawer({ title, onClose, children, closeLabel }) {
  const { boxRef, focusRef } = useDialog(onClose)

  return (
    <div className="admin-modal admin-modal-drawer" role="presentation" onMouseDown={onClose}>
      <aside
        ref={boxRef}
        className="admin-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="admin-row admin-drawer-head">
          <h2 id="drawer-title">{title}</h2>
          <IconButton ref={focusRef} icon={X} label={closeLabel} onClick={onClose} />
        </header>
        <div className="admin-drawer-body">{children}</div>
      </aside>
    </div>
  )
}

export function MetricTile({ label, value, detail, icon: Icon }) {
  return (
    <article className="admin-card admin-metric">
      <div className="admin-metric-top">
        <p className="admin-metric-label">{label}</p>
        {Icon ? (
          <span className="admin-metric-icon">
            <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <p className="admin-metric-value">{value}</p>
      {detail ? <p className="admin-muted">{detail}</p> : null}
    </article>
  )
}

export function StatusPill({ tone, children }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="admin-tip">
      {label ? <p className="admin-tip-label">{label}</p> : null}
      {payload.map((item) => (
        <p key={item.dataKey}>
          {item.name || item.dataKey}: {item.value}
        </p>
      ))}
    </div>
  )
}

export function ChartFrame({ title, summary, children }) {
  return (
    <section className="admin-card admin-chart-card">
      <h2 className="admin-card-title">{title}</h2>
      {summary ? <p className="admin-muted">{summary}</p> : null}
      <div className="admin-chart" dir="ltr">
        {children}
      </div>
    </section>
  )
}

export function when(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value || ''
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export function sampleLine(t, n) {
  return fill(t.sampleN, { n })
}
