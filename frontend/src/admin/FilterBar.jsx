import { useEffect, useId, useRef, useState } from 'react'
import { ArrowDownAZ, ArrowUpAZ, Eraser, Funnel, Search, X } from 'lucide-react'
import { useAdminCopy } from './portal'

const FOCUSABLE =
  'a[href], button:enabled, input:enabled, select:enabled, textarea:enabled, [tabindex]:not([tabindex="-1"])'

/**
 * Shared search + Filters & Sort popover (Inspect360-style).
 * fields: [{ key, label, type: 'select'|'date'|'text', value, onChange, options?: [{value,label}], placeholder? }]
 * sort?: { value, onChange, options, direction: 'asc'|'desc', onDirection }
 */
export default function FilterBar({
  search,
  searchPlaceholder,
  fields = [],
  sort,
  onClear,
  actions,
  className = '',
}) {
  const t = useAdminCopy()
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const panelRef = useRef(null)
  const triggerRef = useRef(null)
  const panelId = useId()

  const activeCount = fields.reduce((count, field) => {
    if (field.ignoreActive) return count
    const idle = field.idleValue ?? (field.type === 'select' ? 'all' : '')
    if (field.value && field.value !== idle) return count + 1
    return count
  }, 0)

  useEffect(() => {
    if (!open) return undefined

    const panel = panelRef.current
    const focusables = () => [...(panel?.querySelectorAll(FOCUSABLE) || [])]
    const first = focusables()[0]
    first?.focus()

    function onPointer(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }

    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        return
      }
      if (event.key !== 'Tab' || !panel) return
      const items = focusables()
      if (!items.length) return
      const firstItem = items[0]
      const lastItem = items[items.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === firstItem || !panel.contains(active))) {
        event.preventDefault()
        lastItem.focus()
      } else if (!event.shiftKey && (active === lastItem || !panel.contains(active))) {
        event.preventDefault()
        firstItem.focus()
      }
    }

    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (open) return undefined
    if (document.activeElement && panelRef.current?.contains(document.activeElement)) {
      triggerRef.current?.focus()
    }
    return undefined
  }, [open])

  return (
    <div className={`filter-bar ${className}`.trim()} ref={rootRef}>
      <div className="filter-bar-main">
        {search ? (
          <label className="filter-bar-search">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">{t.search}</span>
            <input
              className="admin-input"
              value={search.value}
              placeholder={searchPlaceholder || t.filterSearchPlaceholder}
              onChange={(event) => search.onChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && search.onSubmit) {
                  event.preventDefault()
                  search.onSubmit(event)
                }
              }}
            />
            {search.value ? (
              <button
                type="button"
                className="filter-bar-clear-search"
                aria-label={t.clearSearch}
                onClick={() => search.onChange('')}
              >
                <X size={14} />
              </button>
            ) : null}
          </label>
        ) : null}

        <div className="filter-bar-tools">
          <button
            ref={triggerRef}
            type="button"
            className={`filter-bar-trigger${open ? ' is-open' : ''}${activeCount ? ' has-filters' : ''}`}
            aria-expanded={open}
            aria-controls={panelId}
            aria-haspopup="dialog"
            onClick={() => setOpen((value) => !value)}
          >
            <Funnel size={15} strokeWidth={2} aria-hidden="true" />
            <span>{t.filterAdd}</span>
            {activeCount > 0 ? <span className="filter-bar-count">{activeCount}</span> : null}
          </button>
          {onClear && activeCount > 0 ? (
            <button type="button" className="filter-bar-reset" onClick={onClear}>
              <Eraser size={14} aria-hidden="true" />
              {t.logsClearFilters}
            </button>
          ) : null}
          {actions}
        </div>
      </div>

      <div
        className="filter-panel"
        id={panelId}
        role="dialog"
        aria-modal="true"
        aria-label={t.filterPanelTitle}
        hidden={!open}
        ref={panelRef}
      >
        <header className="filter-panel-head">
          <h2>{t.filterPanelTitle}</h2>
          <button type="button" className="filter-panel-close" aria-label={t.close} onClick={() => setOpen(false)}>
            <X size={16} />
          </button>
        </header>

        <div className="filter-panel-body">
          {fields.map((field) => (
            <label key={field.key} className="filter-field">
              <span>{field.label}</span>
              {field.type === 'select' ? (
                <select
                  className="admin-input filter-select"
                  value={field.value}
                  onChange={(event) => field.onChange(event.target.value)}
                >
                  {(field.options || []).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  className="admin-input"
                  type={field.type === 'date' ? 'date' : 'text'}
                  value={field.value}
                  placeholder={field.placeholder}
                  onChange={(event) => field.onChange(event.target.value)}
                />
              )}
            </label>
          ))}

          {sort ? (
            <div className="filter-sort">
              <label className="filter-field filter-sort-field">
                <span>{t.filterSortBy}</span>
                <select
                  className="admin-input filter-select"
                  value={sort.value}
                  onChange={(event) => sort.onChange(event.target.value)}
                >
                  {(sort.options || []).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="filter-sort-dir"
                aria-label={sort.direction === 'asc' ? t.filterSortAsc : t.filterSortDesc}
                onClick={() => sort.onDirection(sort.direction === 'asc' ? 'desc' : 'asc')}
              >
                {sort.direction === 'asc' ? <ArrowUpAZ size={16} /> : <ArrowDownAZ size={16} />}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
