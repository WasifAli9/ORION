import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, FileText, History, Layers, RefreshCw, RotateCcw, Search, Trash2, Upload, X } from 'lucide-react'
import { staffFetch, staffUpload } from '../api'
import { readSession } from '../session'
import { ConfirmDialog, Drawer, IconButton, StatusPill } from '../ui'
import { fill, useAdminCopy } from '../portal'

const MAX_BYTES = 20 * 1024 * 1024

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function allowed(file) {
  const name = file.name.toLowerCase()
  return name.endsWith('.pdf') || name.endsWith('.md') || name.endsWith('.markdown')
}

function friendlyError(message) {
  const text = String(message || '')
  if (/failed to fetch|networkerror|load failed/i.test(text)) return 'offline'
  return 'generic'
}

const TONE = {
  Active: 'success',
  Failed: 'critical',
  Deleted: 'warning',
  Processing: 'warning',
  Uploaded: 'info',
}

export default function KnowledgeBase() {
  const t = useAdminCopy()
  const admin = readSession()?.role === 'administrator'
  const [docs, setDocs] = useState([])
  const [topics, setTopics] = useState([])
  const [topic, setTopic] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [noticeKind, setNoticeKind] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [preview, setPreview] = useState(null)
  const [chunks, setChunks] = useState([])
  const [chunksLoading, setChunksLoading] = useState(false)
  const [history, setHistory] = useState(null)
  const [removeId, setRemoveId] = useState('')
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState([])
  const [searched, setSearched] = useState(false)
  const [searching, setSearching] = useState(false)
  const [filter, setFilter] = useState('all')
  const [dragOver, setDragOver] = useState(false)

  const stats = useMemo(() => {
    const alive = docs.filter((doc) => doc.status !== 'Deleted')
    return {
      total: alive.length,
      active: alive.filter((doc) => doc.status === 'Active').length,
      failed: alive.filter((doc) => doc.status === 'Failed').length,
    }
  }, [docs])

  const visible = useMemo(() => {
    return docs.filter((doc) => {
      if (filter === 'active') return doc.status === 'Active'
      if (filter === 'failed') return doc.status === 'Failed'
      if (filter === 'deleted') return doc.status === 'Deleted'
      return doc.status !== 'Deleted'
    })
  }, [docs, filter])

  async function loadDocs() {
    setLoading(true)
    try {
      const body = await staffFetch('/api/documents')
      setDocs(body.items || [])
      const nextTopics = body.topics || []
      setTopics(nextTopics)
      setTopic((current) => current || nextTopics[0] || '')
      setNotice('')
      setNoticeKind('')
    } catch (err) {
      setNoticeKind(friendlyError(err.message))
      setNotice(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDocs()
  }, [])

  useEffect(() => {
    if (!preview) {
      setChunks([])
      return undefined
    }
    let stop = false
    setChunksLoading(true)
    staffFetch(`/api/documents/${preview}/chunks`)
      .then((body) => {
        if (!stop) setChunks(body.items || [])
      })
      .catch((err) => {
        if (!stop) {
          setNoticeKind(friendlyError(err.message))
          setNotice(err.message)
        }
      })
      .finally(() => {
        if (!stop) setChunksLoading(false)
      })
    return () => {
      stop = true
    }
  }, [preview])

  async function ingest(file) {
    setError('')
    if (!admin) {
      setError(t.kbAdminOnly)
      return
    }
    if (!allowed(file)) {
      setError(t.rejectType)
      return
    }
    if (file.size > MAX_BYTES) {
      setError(t.rejectSize)
      return
    }
    if (!topic) {
      setError(t.kbNeedTopic)
      return
    }
    const form = new FormData()
    form.append('topic', topic)
    form.append('file', file)
    setBusy(true)
    setProgress(18)
    const timer = window.setInterval(() => setProgress((value) => Math.min(90, value + 12)), 400)
    try {
      const doc = await staffUpload('/api/documents', form)
      setDocs((rows) => {
        const rest = rows.filter((item) => item.id !== doc.id)
        return [doc, ...rest]
      })
      if (doc.status === 'Failed') setError(doc.error || t.kbIngestFailed)
      setProgress(100)
      setNotice('')
      setNoticeKind('')
    } catch (err) {
      setError(err.message)
    } finally {
      window.clearInterval(timer)
      setBusy(false)
      window.setTimeout(() => setProgress(0), 400)
    }
  }

  function onFiles(fileList) {
    const file = fileList?.[0]
    if (file) ingest(file)
  }

  async function runSearch(event) {
    event.preventDefault()
    const q = query.trim()
    if (q.length < 2) {
      setHits([])
      setSearched(false)
      return
    }
    setSearching(true)
    setSearched(true)
    try {
      const body = await staffFetch(`/api/knowledge/search?q=${encodeURIComponent(q)}`)
      setHits(body.items || [])
      setNotice('')
      setNoticeKind('')
    } catch (err) {
      setNoticeKind(friendlyError(err.message))
      setNotice(err.message)
    } finally {
      setSearching(false)
    }
  }

  async function retry(docId) {
    try {
      const doc = await staffFetch(`/api/documents/${docId}/retry`, { method: 'POST' })
      setDocs((rows) => rows.map((item) => (item.id === docId ? doc : item)))
    } catch (err) {
      setNoticeKind(friendlyError(err.message))
      setNotice(err.message)
    }
  }

  async function rollback(docId, version) {
    const form = new FormData()
    form.append('version', String(version.n))
    try {
      const doc = await staffUpload(`/api/documents/${docId}/rollback`, form)
      setDocs((rows) => rows.map((item) => (item.id === docId ? doc : item)))
      setHistory(null)
    } catch (err) {
      setNoticeKind(friendlyError(err.message))
      setNotice(err.message)
    }
  }

  const historyDoc = docs.find((doc) => doc.id === history)
  const previewDoc = docs.find((doc) => doc.id === preview)
  const offline = noticeKind === 'offline'

  return (
    <div className="kb-page">
      <header className="kb-hero">
        <div className="kb-hero-copy">
          <p className="kb-eyebrow">{t.kbEyebrow}</p>
          <div className="kb-hero-title">
            <h1>{t.kbTitle}</h1>
            <span className="kb-badge">{t.kbBadge}</span>
          </div>
          <p className="kb-lede">{t.kbBodyShort}</p>
        </div>
        <div className="kb-hero-aside">
          <dl className="kb-stats" aria-label={t.kbOverview}>
            <div>
              <dt>{t.documents}</dt>
              <dd>{loading ? '—' : stats.total}</dd>
            </div>
            <div>
              <dt>{t.active}</dt>
              <dd>{loading ? '—' : stats.active}</dd>
            </div>
            <div>
              <dt>{t.failed}</dt>
              <dd className={stats.failed ? 'is-warn' : undefined}>{loading ? '—' : stats.failed}</dd>
            </div>
          </dl>
          <IconButton icon={RefreshCw} label={t.kbRefresh} onClick={loadDocs} disabled={loading} />
        </div>
      </header>

      {notice ? (
        <div className={`kb-banner ${offline ? 'is-offline' : ''}`} role="status">
          <AlertTriangle size={18} aria-hidden="true" />
          <div>
            <strong>{offline ? t.kbOfflineTitle : t.kbErrorTitle}</strong>
            <p>{offline ? t.kbOfflineBody : notice}</p>
          </div>
          <IconButton icon={RefreshCw} label={t.kbRefresh} tone="primary" onClick={loadDocs} />
        </div>
      ) : null}

      <section className="kb-workspace" aria-label={t.documents}>
        <div className="kb-toolbar">
          <div className="kb-filters" role="tablist" aria-label={t.status}>
            {[
              ['all', t.kbFilterAlive],
              ['active', t.active],
              ['failed', t.failed],
              ['deleted', t.kbFilterDeleted],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={filter === value}
                className={`kb-chip ${filter === value ? 'is-on' : ''}`}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <form className="kb-search" onSubmit={runSearch}>
            <label className="kb-search-field">
              <span className="sr-only">{t.kbSearchTitle}</span>
              <Search size={16} aria-hidden="true" />
              <input
                className="admin-input"
                value={query}
                placeholder={t.kbSearchHint}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <IconButton
              type="submit"
              icon={Search}
              label={searching ? t.kbSearching : t.kbSearchRun}
              tone="primary"
              disabled={searching}
            />
          </form>
        </div>

        {searched ? (
          <div className="kb-hits" aria-live="polite">
            <div className="kb-hits-head">
              <h2>{t.kbSearchTitle}</h2>
              <IconButton
                icon={X}
                label={t.kbClearSearch}
                onClick={() => {
                  setSearched(false)
                  setHits([])
                  setQuery('')
                }}
              />
            </div>
            {hits.length === 0 ? (
              <p className="kb-empty-line">{t.kbSearchNoHits}</p>
            ) : (
              <ul className="kb-hit-list">
                {hits.map((hit, index) => (
                  <li key={`${hit.title}-${hit.heading}-${index}`}>
                    <strong>
                      {hit.title}
                      {hit.heading ? ` · ${hit.heading}` : ''}
                    </strong>
                    <p>{hit.text}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {admin ? (
          <div
            className={`kb-drop ${busy ? 'is-busy' : ''} ${dragOver ? 'is-over' : ''}`}
            onDragEnter={(event) => {
              event.preventDefault()
              setDragOver(true)
            }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => setDragOver(false)}
            onDrop={(event) => {
              event.preventDefault()
              setDragOver(false)
              onFiles(event.dataTransfer.files)
            }}
          >
            <div className="kb-drop-main">
              <span className="kb-drop-icon" aria-hidden="true">
                <Upload size={20} />
              </span>
              <div>
                <p className="kb-drop-title">{t.kbUploadTitle}</p>
                <p className="kb-drop-hint">{t.kbUploadHint}</p>
              </div>
            </div>
            <div className="kb-drop-actions">
              <label className="kb-topic">
                <span className="sr-only">{t.kbTopic}</span>
                <select className="admin-input" value={topic} onChange={(event) => setTopic(event.target.value)}>
                  {topics.length === 0 ? <option value="">{t.kbNoTopics}</option> : null}
                  {topics.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="admin-btn kb-browse">
                {t.browse}
                <input
                  type="file"
                  accept=".pdf,.md,.markdown,application/pdf,text/markdown"
                  onChange={(event) => {
                    onFiles(event.target.files)
                    event.target.value = ''
                  }}
                />
              </label>
            </div>
            {busy ? (
              <div className="admin-progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress} role="progressbar">
                <span style={{ width: `${progress}%` }} />
              </div>
            ) : null}
            {error ? (
              <p className="kb-error" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        ) : (
          <p className="kb-operator">{t.kbOperatorNote}</p>
        )}

        <div className="kb-list">
          {loading ? (
            <p className="kb-empty-line">{t.kbLoading}</p>
          ) : visible.length === 0 ? (
            <div className="kb-empty">
              <FileText size={28} aria-hidden="true" />
              <p className="kb-empty-title">{offline ? t.kbOfflineTitle : t.kbEmptyTitle}</p>
              <p className="kb-empty-body">{offline ? t.kbOfflineBody : t.kbEmptyBody}</p>
            </div>
          ) : (
            <ul className="kb-rows">
              {visible.map((doc) => (
                <li key={doc.id} className={`kb-row is-${doc.status.toLowerCase()}`}>
                  <div className="kb-row-main">
                    <span className="kb-row-icon" aria-hidden="true">
                      <FileText size={16} />
                    </span>
                    <div className="kb-row-copy">
                      <div className="kb-row-top">
                        <strong>{doc.title}</strong>
                        <StatusPill tone={TONE[doc.status] || 'info'}>{t[doc.status.toLowerCase()] || doc.status}</StatusPill>
                      </div>
                      <p className="kb-row-meta">
                        <span>{doc.topic}</span>
                        <span>{doc.type}</span>
                        <span>{formatSize(doc.size)}</span>
                        <span>
                          {t.version} {doc.version}
                        </span>
                        {doc.chunk_count != null ? <span>{fill(t.kbChunkCount, { n: doc.chunk_count })}</span> : null}
                        <span>
                          {doc.uploader} · {doc.uploaded}
                        </span>
                      </p>
                      {doc.status === 'Failed' && doc.error ? <p className="kb-error">{doc.error}</p> : null}
                    </div>
                  </div>
                  <div className="kb-row-actions">
                    <IconButton icon={Layers} label={t.chunks} onClick={() => setPreview(doc.id)} />
                    <IconButton icon={History} label={t.history} onClick={() => setHistory(doc.id)} />
                    {admin && doc.status === 'Failed' ? (
                      <IconButton icon={RefreshCw} label={t.retry} onClick={() => retry(doc.id)} />
                    ) : null}
                    {admin && doc.status !== 'Deleted' ? (
                      <IconButton icon={Trash2} label={t.delete} tone="danger" onClick={() => setRemoveId(doc.id)} />
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {historyDoc ? (
        <Drawer title={t.history} closeLabel={t.close} onClose={() => setHistory(null)}>
          <ul className="admin-list">
            {(historyDoc.versions || []).map((version) => (
              <li key={version.n}>
                <span>
                  v{version.n} · {version.date} · {version.status}
                </span>
                {admin && version.status === 'Archived' ? (
                  <IconButton icon={RotateCcw} label={t.rollback} onClick={() => rollback(historyDoc.id, version)} />
                ) : null}
              </li>
            ))}
          </ul>
        </Drawer>
      ) : null}

      {previewDoc ? (
        <Drawer title={t.chunks} closeLabel={t.close} onClose={() => setPreview(null)}>
          {chunksLoading ? (
            <p className="admin-muted">{t.kbLoading}</p>
          ) : chunks.length === 0 ? (
            <p className="admin-muted">{t.kbNoChunks}</p>
          ) : (
            <ul className="admin-list">
              {chunks.map((chunk, index) => (
                <li key={`${chunk.section}-${index}`}>
                  <strong>{chunk.section || t.none}</strong>
                  <p>{chunk.text}</p>
                </li>
              ))}
            </ul>
          )}
        </Drawer>
      ) : null}

      {removeId ? (
        <ConfirmDialog
          title={t.deleteTitle}
          body={t.deleteBody}
          confirmLabel={t.delete}
          cancelLabel={t.cancel}
          danger
          onClose={() => setRemoveId('')}
          onConfirm={async () => {
            try {
              await staffFetch(`/api/documents/${removeId}`, { method: 'DELETE' })
              setDocs((rows) =>
                rows.map((doc) =>
                  doc.id === removeId
                    ? {
                        ...doc,
                        status: 'Deleted',
                        versions: (doc.versions || []).map((version) => ({
                          ...version,
                          status: version.status === 'Active' ? 'Archived' : version.status,
                        })),
                      }
                    : doc,
                ),
              )
              setRemoveId('')
            } catch (err) {
              setNoticeKind(friendlyError(err.message))
              setNotice(err.message)
              setRemoveId('')
            }
          }}
        />
      ) : null}
    </div>
  )
}
