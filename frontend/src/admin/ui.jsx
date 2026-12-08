import { useEffect, useRef } from 'react'
import { fill } from './portal'

export function SampleMark({ children }) {
  return <span className="sample-mark">{children}</span>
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
        <div className="admin-row">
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
    <div className="admin-modal" role="presentation" onMouseDown={onClose}>
      <aside
        ref={boxRef}
        className="admin-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="admin-row">
          <h2 id="drawer-title">{title}</h2>
          <button type="button" className="admin-btn admin-btn-ghost" ref={focusRef} onClick={onClose}>
            {closeLabel}
          </button>
        </header>
        {children}
      </aside>
    </div>
  )
}

export function MetricTile({ label, value, detail }) {
  return (
    <article className="admin-card admin-metric">
      <p className="admin-metric-label">{label}</p>
      <p className="admin-metric-value">{value}</p>
      <p className="admin-muted">{detail}</p>
    </article>
  )
}

export function StatusPill({ tone, children }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function ChartFrame({ title, summary, children }) {
  return (
    <section className="admin-card">
      <h2 className="admin-card-title">{title}</h2>
      <p className="admin-muted">{summary}</p>
      <div className="admin-chart" dir="ltr">
        {children}
      </div>
    </section>
  )
}

export function sampleLine(t, n) {
  return fill(t.sampleN, { n })
}
