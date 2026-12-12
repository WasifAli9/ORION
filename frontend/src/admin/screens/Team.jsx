import { useEffect, useMemo, useState } from 'react'
import {
  KeyRound,
  Plus,
  RefreshCw,
  UserCheck,
  UserX,
} from 'lucide-react'
import { staffFetch } from '../api'
import FilterBar from '../FilterBar'
import { readSession } from '../session'
import { ConfirmDialog, EmptyState, IconButton, PageHeader, StatusPill } from '../ui'
import { fill, useAdminCopy } from '../portal'

const EMPTY = { name: '', email: '', role: 'operator', password: '' }

function initials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export default function Team() {
  const t = useAdminCopy()
  const session = readSession()
  const [people, setPeople] = useState([])
  const [draft, setDraft] = useState(EMPTY)
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [sortBy, setSortBy] = useState('name')
  const [sortDir, setSortDir] = useState('asc')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [disableId, setDisableId] = useState(null)
  const [resetTarget, setResetTarget] = useState(null)
  const [resetPassword, setResetPassword] = useState('')
  const [showForm, setShowForm] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const body = await staffFetch('/api/staff')
      setPeople(body.items || [])
      setNotice('')
    } catch (error) {
      setNotice(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load().catch(() => {})
  }, [])

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const next = people.filter((row) => {
      if (filter === 'admins' && row.role !== 'administrator') return false
      if (filter === 'operators' && row.role !== 'operator') return false
      if (filter === 'inactive' && row.active) return false
      if (filter === 'active' && !row.active) return false
      if (!needle) return true
      return `${row.name} ${row.email}`.toLowerCase().includes(needle)
    })
    const factor = sortDir === 'asc' ? 1 : -1
    return [...next].sort((a, b) => {
      const left = String(a[sortBy] || '')
      const right = String(b[sortBy] || '')
      return left.localeCompare(right) * factor
    })
  }, [people, filter, query, sortBy, sortDir])

  async function createAccount(event) {
    event.preventDefault()
    setBusyId('create')
    try {
      await staffFetch('/api/staff', {
        method: 'POST',
        body: JSON.stringify({
          name: draft.name.trim(),
          email: draft.email.trim().toLowerCase(),
          role: draft.role,
          password: draft.password,
        }),
      })
      setDraft(EMPTY)
      setShowForm(false)
      setNotice(t.teamCreated)
      await load()
    } catch (error) {
      setNotice(error.message)
    } finally {
      setBusyId(null)
    }
  }

  async function patchAccount(id, payload) {
    setBusyId(id)
    try {
      await staffFetch(`/api/staff/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      })
      setNotice(t.teamUpdated)
      await load()
    } catch (error) {
      setNotice(error.message)
    } finally {
      setBusyId(null)
      setDisableId(null)
    }
  }

  async function submitReset(event) {
    event.preventDefault()
    if (!resetTarget) return
    setBusyId(resetTarget.id)
    try {
      await staffFetch(`/api/staff/${resetTarget.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ password: resetPassword }),
      })
      setNotice(t.teamPasswordReset)
      setResetTarget(null)
      setResetPassword('')
    } catch (error) {
      setNotice(error.message)
    } finally {
      setBusyId(null)
    }
  }

  const disableTarget = people.find((row) => row.id === disableId)

  return (
    <div className="team-page">
      <PageHeader title={t.teamTitle} body={t.teamBody}>
        <div className="team-head-actions">
          <IconButton icon={RefreshCw} label={t.refresh} className={loading ? 'ops-refresh is-spinning' : ''} onClick={() => load()} />
          <button type="button" className="admin-btn" onClick={() => setShowForm((value) => !value)}>
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            {t.teamAdd}
          </button>
        </div>
      </PageHeader>

      {notice ? (
        <p className="ops-notice" role="status">
          {notice}
        </p>
      ) : null}

      {showForm ? (
        <section className="admin-card team-form-card">
          <div className="team-form-head">
            <div>
              <p className="ops-eyebrow">{t.teamAdd}</p>
              <h2 className="admin-card-title">{t.createStaff}</h2>
              <p className="admin-muted">{t.teamAddHint}</p>
            </div>
          </div>
          <form className="team-form" onSubmit={createAccount}>
            <label>
              {t.name}
              <input
                className="admin-input"
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                required
                autoComplete="off"
              />
            </label>
            <label>
              {t.email}
              <input
                className="admin-input"
                type="email"
                value={draft.email}
                onChange={(event) => setDraft({ ...draft, email: event.target.value })}
                required
                autoComplete="off"
              />
            </label>
            <label>
              {t.role}
              <select className="admin-input" value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value })}>
                <option value="operator">{t.roleOperator}</option>
                <option value="administrator">{t.roleAdmin}</option>
              </select>
            </label>
            <label>
              {t.accountPassword}
              <input
                className="admin-input"
                type="password"
                value={draft.password}
                onChange={(event) => setDraft({ ...draft, password: event.target.value })}
                required
                minLength={8}
                autoComplete="new-password"
              />
            </label>
            <div className="team-form-actions">
              <button type="button" className="admin-btn is-ghost" onClick={() => setShowForm(false)}>
                {t.cancel}
              </button>
              <button type="submit" className="admin-btn" disabled={busyId === 'create'}>
                {t.createStaff}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="admin-card team-list-card">
        <div className="team-toolbar">
          <FilterBar
            search={{ value: query, onChange: setQuery }}
            searchPlaceholder={t.teamSearchPlaceholder}
            fields={[
              {
                key: 'view',
                label: t.teamFilters,
                type: 'select',
                value: filter,
                onChange: setFilter,
                options: [
                  { value: 'all', label: t.all },
                  { value: 'active', label: t.activeLabel },
                  { value: 'admins', label: t.roleAdmin },
                  { value: 'operators', label: t.roleOperator },
                  { value: 'inactive', label: t.inactiveLabel },
                ],
              },
            ]}
            sort={{
              value: sortBy,
              onChange: setSortBy,
              direction: sortDir,
              onDirection: setSortDir,
              options: [
                { value: 'name', label: t.name },
                { value: 'email', label: t.email },
                { value: 'role', label: t.role },
              ],
            }}
            onClear={() => {
              setFilter('all')
              setQuery('')
              setSortBy('name')
              setSortDir('asc')
            }}
          />
        </div>

        {loading ? (
          <p className="admin-muted">{t.teamLoading}</p>
        ) : rows.length === 0 ? (
          <EmptyState title={t.teamEmptyTitle} body={t.teamEmptyBody} />
        ) : (
          <ul className="team-grid">
            {rows.map((person) => {
              const self = session?.email === person.email
              return (
                <li key={person.id} className={`team-card${person.active ? '' : ' is-inactive'}`}>
                  <div className="team-card-top">
                    <span className={`team-avatar${person.role === 'administrator' ? ' is-admin' : ''}`} aria-hidden="true">
                      {initials(person.name)}
                    </span>
                    <div className="team-card-copy">
                      <strong>
                        {person.name}
                        {self ? <em>{t.teamYou}</em> : null}
                      </strong>
                      <span>{person.email}</span>
                    </div>
                    <StatusPill tone={person.active ? 'success' : 'warning'}>
                      {person.active ? t.activeLabel : t.inactiveLabel}
                    </StatusPill>
                  </div>

                  <div className="team-card-meta">
                    <label>
                      <span>{t.role}</span>
                      <select
                        className="admin-input"
                        value={person.role}
                        disabled={busyId === person.id}
                        aria-label={`${t.role} ${person.name}`}
                        onChange={(event) => patchAccount(person.id, { role: event.target.value })}
                      >
                        <option value="operator">{t.roleOperator}</option>
                        <option value="administrator">{t.roleAdmin}</option>
                      </select>
                    </label>
                  </div>

                  <div className="team-card-actions">
                    <IconButton
                      icon={KeyRound}
                      label={t.resetPassword}
                      disabled={busyId === person.id}
                      onClick={() => {
                        setResetTarget(person)
                        setResetPassword('')
                      }}
                    />
                    {person.active ? (
                      <IconButton
                        icon={UserX}
                        label={t.deactivate}
                        tone="danger"
                        disabled={busyId === person.id || self}
                        onClick={() => setDisableId(person.id)}
                      />
                    ) : (
                      <IconButton
                        icon={UserCheck}
                        label={t.reactivate}
                        tone="primary"
                        disabled={busyId === person.id}
                        onClick={() => patchAccount(person.id, { active: true })}
                      />
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <p className="admin-muted team-footnote">{fill(t.teamShowing, { n: rows.length, total: people.length })}</p>
      </section>

      {disableTarget ? (
        <ConfirmDialog
          title={t.deactivateTitle}
          body={t.deactivateBody}
          confirmLabel={t.deactivate}
          cancelLabel={t.cancel}
          danger
          onClose={() => setDisableId(null)}
          onConfirm={() => patchAccount(disableTarget.id, { active: false })}
        />
      ) : null}

      {resetTarget ? (
        <div className="admin-modal" role="presentation" onMouseDown={() => setResetTarget(null)}>
          <div
            className="admin-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="team-reset-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h2 id="team-reset-title">{t.resetPassword}</h2>
            <p>{fill(t.teamResetBody, { name: resetTarget.name, email: resetTarget.email })}</p>
            <form onSubmit={submitReset}>
              <label>
                {t.teamNewPassword}
                <input
                  className="admin-input"
                  type="password"
                  value={resetPassword}
                  onChange={(event) => setResetPassword(event.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
              </label>
              <div className="admin-row admin-dialog-actions">
                <button type="button" className="admin-btn is-ghost" onClick={() => setResetTarget(null)}>
                  {t.cancel}
                </button>
                <button type="submit" className="admin-btn" disabled={busyId === resetTarget.id}>
                  {t.resetPassword}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  )
}
