import { useState } from 'react'
import { DOCUMENTS, cloneSample } from '../sampleData'
import { ConfirmDialog, Drawer, StatusPill, sampleLine } from '../ui'
import { useAdminCopy } from '../portal'

const MAX_BYTES = 20 * 1024 * 1024

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

async function checksumOf(file) {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function allowed(file) {
  const name = file.name.toLowerCase()
  return name.endsWith('.pdf') || name.endsWith('.md') || name.endsWith('.markdown')
}

export default function KnowledgeBase() {
  const t = useAdminCopy()
  const [docs, setDocs] = useState(() => cloneSample(DOCUMENTS))
  const [error, setError] = useState('')
  const [progress, setProgress] = useState(0)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState(null)
  const [history, setHistory] = useState(null)
  const [removeId, setRemoveId] = useState('')

  const tone = {
    Active: 'success',
    Failed: 'critical',
    Deleted: 'warning',
    Archived: 'info',
    Queued: 'info',
    Processing: 'warning',
    Uploaded: 'info',
  }

  async function ingest(file) {
    setError('')
    if (!allowed(file)) {
      setError(t.rejectType)
      return
    }
    if (file.size > MAX_BYTES) {
      setError(t.rejectSize)
      return
    }
    const checksum = await checksumOf(file)
    const duplicate = docs.some(
      (doc) => doc.status !== 'Deleted' && doc.versions.some((version) => version.status === 'Active' && version.checksum === checksum),
    )
    if (duplicate) {
      setError(t.rejectDuplicate)
      return
    }
    const id = `doc-${checksum.slice(0, 8)}`
    const today = new Date().toISOString().slice(0, 10)
    const existing = docs.find((doc) => doc.title === file.name && doc.status !== 'Deleted')
    setBusy(true)
    setProgress(12)
    const timer = window.setInterval(() => setProgress((value) => Math.min(90, value + 16)), 180)
    window.setTimeout(() => {
      window.clearInterval(timer)
      setProgress(100)
      setDocs((rows) => {
        if (!existing) {
          return [
            {
              id,
              title: file.name,
              type: file.name.toLowerCase().endsWith('.pdf') ? 'PDF' : 'Markdown',
              size: file.size,
              status: 'Active',
              version: 1,
              uploader: 'Sample administrator',
              uploaded: today,
              checksum,
              versions: [{ n: 1, status: 'Active', date: today, checksum }],
              chunks: [{ section: 'Sample', text: 'Sample chunk created in this preview. Parsing did not run on a server.' }],
            },
            ...rows,
          ]
        }
        return rows.map((doc) => {
          if (doc.id !== existing.id) return doc
          const next = doc.version + 1
          return {
            ...doc,
            status: 'Active',
            version: next,
            size: file.size,
            uploaded: today,
            checksum,
            versions: [
              { n: next, status: 'Active', date: today, checksum },
              ...doc.versions.map((version) => ({ ...version, status: version.status === 'Active' ? 'Archived' : version.status })),
            ],
          }
        })
      })
      setBusy(false)
      setProgress(0)
    }, 900)
  }

  function onFiles(fileList) {
    const file = fileList?.[0]
    if (file) ingest(file)
  }

  function rollback(docId, version) {
    setDocs((rows) =>
      rows.map((doc) => {
        if (doc.id !== docId) return doc
        return {
          ...doc,
          status: 'Active',
          version: version.n,
          checksum: version.checksum,
          versions: doc.versions.map((item) => ({
            ...item,
            status: item.n === version.n ? 'Active' : item.status === 'Deleted' ? item.status : 'Archived',
          })),
        }
      }),
    )
  }

  function retry(docId) {
    setDocs((rows) =>
      rows.map((doc) => {
        if (doc.id !== docId) return doc
        return {
          ...doc,
          status: 'Active',
          versions: doc.versions.map((item) => ({ ...item, status: item.n === doc.version ? 'Active' : 'Archived' })),
        }
      }),
    )
  }

  return (
    <div className="admin-stack">
      <header className="admin-card">
        <h1>{t.kbTitle}</h1>
        <p className="admin-muted">{t.kbBody}</p>
        <label
          className={`admin-drop ${busy ? 'is-busy' : ''}`}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            onFiles(event.dataTransfer.files)
          }}
        >
          {t.drop}
          <input
            type="file"
            accept=".pdf,.md,.markdown,application/pdf,text/markdown"
            onChange={(event) => {
              onFiles(event.target.files)
              event.target.value = ''
            }}
          />
          <span className="admin-btn">{t.browse}</span>
        </label>
        {busy ? (
          <div className="admin-progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress} role="progressbar">
            <span style={{ width: `${progress}%` }} />
          </div>
        ) : null}
        {error ? <p role="alert">{error}</p> : null}
      </header>
      <section className="admin-card">
        <h2 className="admin-card-title">{t.documents}</h2>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{t.name}</th>
                <th>{t.type}</th>
                <th>{t.size}</th>
                <th>{t.version}</th>
                <th>{t.status}</th>
                <th>{t.uploader}</th>
                <th>{t.uploaded}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {docs.map((doc) => (
                <tr key={doc.id}>
                  <td>{doc.title}</td>
                  <td>{doc.type}</td>
                  <td className="whitespace-nowrap">{formatSize(doc.size)}</td>
                  <td>{doc.version}</td>
                  <td>
                    <StatusPill tone={tone[doc.status] || 'info'}>{t[doc.status.toLowerCase()] || t[doc.status === 'Uploaded' ? 'uploadedStatus' : doc.status.toLowerCase()] || doc.status}</StatusPill>
                  </td>
                  <td>{doc.uploader}</td>
                  <td className="whitespace-nowrap">{doc.uploaded}</td>
                  <td className="admin-row">
                    <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setHistory(doc.id)}>
                      {t.history}
                    </button>
                    <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setPreview(doc.id)}>
                      {t.chunks}
                    </button>
                    {doc.status === 'Failed' ? (
                      <button type="button" className="admin-btn" onClick={() => retry(doc.id)}>
                        {t.retry}
                      </button>
                    ) : null}
                    {doc.status !== 'Deleted' ? (
                      <button type="button" className="admin-btn admin-btn-danger" onClick={() => setRemoveId(doc.id)}>
                        {t.delete}
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {history ? (
        <Drawer title={t.history} closeLabel={t.close} onClose={() => setHistory(null)}>
          <ul className="admin-list">
            {docs
              .find((doc) => doc.id === history)
              ?.versions.map((version) => (
                <li key={version.n}>
                  <span>
                    v{version.n} · {version.date} · {version.status}
                  </span>
                  {version.status === 'Archived' ? (
                    <button type="button" className="admin-btn admin-btn-ghost" onClick={() => rollback(history, version)}>
                      {t.rollback}
                    </button>
                  ) : null}
                </li>
              ))}
          </ul>
        </Drawer>
      ) : null}
      {preview ? (
        <Drawer title={t.chunks} closeLabel={t.close} onClose={() => setPreview(null)}>
          <p className="admin-muted">{sampleLine(t, docs.find((doc) => doc.id === preview)?.chunks.length || 0)}</p>
          <ul className="admin-list">
            {docs
              .find((doc) => doc.id === preview)
              ?.chunks.map((chunk) => (
                <li key={chunk.section}>
                  <strong>{chunk.section}</strong>
                  <p>{chunk.text}</p>
                </li>
              ))}
          </ul>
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
          onConfirm={() => {
            setDocs((rows) =>
              rows.map((doc) =>
                doc.id === removeId
                  ? {
                      ...doc,
                      status: 'Deleted',
                      versions: doc.versions.map((version) => ({
                        ...version,
                        status: version.status === 'Active' ? 'Archived' : version.status,
                      })),
                    }
                  : doc,
              ),
            )
            setRemoveId('')
          }}
        />
      ) : null}
    </div>
  )
}
