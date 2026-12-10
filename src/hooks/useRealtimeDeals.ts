import { useEffect } from 'react'
import { dealService, simulationStore, USE_MOCK } from '@/api'
import type { Deal, DealId } from '@/domain'
import { useDealsStore } from '@/store/dealsStore'

/** How often buffered teammate changes are applied. */
const FLUSH_INTERVAL_MS = 250

/**
 * Buffers teammates' changes without touching the screen.
 *
 * Events are coalesced in a Map (newest version per deal wins) and handed to
 * the store as ONE batch every 250 ms, so a burst of 1,000 edits costs a
 * handful of state updates. The store only adds them to `pendingRemote` -
 * `byId` and `viewIds` are untouched, and nothing on screen changes, until
 * the user presses Apply on the pending-updates pill.
 *
 * Changes arriving during the initial load stay buffered until it finishes,
 * so an older page can't overwrite a newer live change.
 */
export function useRealtimeDeals(): void {
  useEffect(() => {
    const buffer = new Map<DealId, { deal: Deal; actorName: string }>()

    const unsubscribe = dealService.subscribeToChanges((events) => {
      for (const { deal, actorName } of events) {
        const held = buffer.get(deal.id)
        if (held === undefined || deal.version > held.deal.version) {
          buffer.set(deal.id, { deal, actorName })
        }
      }
    })

    const timer = setInterval(() => {
      const store = useDealsStore.getState()
      if (buffer.size === 0 || store.status !== 'success') return
      const items = [...buffer.values()]
      buffer.clear()

      const startedAt = performance.now()
      store.receiveRemote(items)
      if (USE_MOCK) simulationStore.recordClientBatch(items.length, performance.now() - startedAt)
    }, FLUSH_INTERVAL_MS)

    return () => {
      unsubscribe()
      clearInterval(timer)
    }
  }, [])
}
