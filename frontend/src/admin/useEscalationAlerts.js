import { useCallback, useEffect, useState } from 'react'
import { operatorSocketUrl, staffFetch } from './api'
import { needsAccept, withStaff } from './escalationState'
import { readSession } from './session'

const POLL_MS = 15000

export default function useEscalationAlerts() {
  const [items, setItems] = useState([])
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    try {
      const body = await staffFetch('/api/escalations')
      setItems(body.items || [])
      setError('')
    } catch (err) {
      setError(err.message || 'Request failed')
    }
  }, [])

  useEffect(() => {
    refresh()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return
      refresh()
    }, POLL_MS)
    const onFocus = () => refresh()
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [refresh])

  useEffect(() => {
    let socket
    let closed = false
    try {
      socket = new WebSocket(operatorSocketUrl())
    } catch {
      return undefined
    }
    socket.onmessage = (event) => {
      let message
      try {
        message = JSON.parse(event.data)
      } catch {
        return
      }
      if (message.type === 'session_closed') {
        const cid = message.conversation_id
        if (cid) {
          setItems((rows) =>
            rows.map((item) =>
              item.conversation_id === cid
                ? { ...item, status: 'cancelled', phase: 'ai' }
                : item,
            ),
          )
        }
        refresh()
        return
      }
      if (message.type === 'case_update' && message.case) {
        const next = message.case
        setItems((rows) => {
          const index = rows.findIndex((item) => item.id === next.id)
          if (index < 0) return [next, ...rows]
          return rows.map((item, i) => (i === index ? { ...item, ...next } : item))
        })
        refresh()
        return
      }
      if (message.type === 'new_case') {
        if (message.case) {
          setItems((rows) => {
            if (rows.some((item) => item.id === message.case.id)) return rows
            return [message.case, ...rows]
          })
        }
        refresh()
      }
    }
    socket.onclose = () => {
      if (closed) return
      // Polling remains the fallback when the operator socket drops.
    }
    return () => {
      closed = true
      socket.close()
    }
  }, [refresh])

  const session = readSession()
  const pending = items.filter(needsAccept)
  const mineLive = items.filter(
    (item) => withStaff(item) && item.owner_email === session?.email && item.phase === 'operator',
  )

  return {
    items,
    pending,
    pendingCount: pending.length,
    liveCount: mineLive.length,
    error,
    refresh,
  }
}
