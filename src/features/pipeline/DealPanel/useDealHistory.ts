import { useEffect, useState } from 'react'
import { dealService, isAbortError } from '@/api'
import { describeHistory, type DealHistoryEntry, type DealId, type HistoryRow } from '@/domain'

export type HistoryStatus = 'loading' | 'error' | 'success'

export interface HistoryState {
  readonly status: HistoryStatus
  readonly rows: readonly HistoryRow[]
  readonly retry: () => void
}

/** A deal's move history, fetched fresh each time `id` changes (never cached, never stale). */
export function useDealHistory(id: DealId | null): HistoryState {
  const [status, setStatus] = useState<HistoryStatus>('loading')
  const [entries, setEntries] = useState<readonly DealHistoryEntry[]>([])

  const [loadedFor, setLoadedFor] = useState(id)
  if (loadedFor !== id) {
    setLoadedFor(id)
    setStatus('loading')
    setEntries([])
  }

  useEffect(() => {
    if (id === null) return
    const controller = new AbortController()
    dealService
      .fetchHistory(id, controller.signal)
      .then((result) => {
        setEntries(result)
        setStatus('success')
      })
      .catch((error) => {
        if (!isAbortError(error)) setStatus('error')
      })
    return () => controller.abort()
  }, [id])

  const retry = () => {
    if (id === null) return
    setStatus('loading')
    dealService
      .fetchHistory(id)
      .then((result) => {
        setEntries(result)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }

  return { status, rows: describeHistory(entries), retry }
}
