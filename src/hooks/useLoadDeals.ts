import { useEffect } from 'react'
import { dealService, isAbortError } from '@/api'
import { useDealsStore } from '@/store/dealsStore'

/** Let the browser paint/handle input between page loads. */
const yieldToBrowser = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

/**
 * Streams all deals page by page. The list becomes usable after the first
 * page lands while the remaining pages keep arriving. Aborts on unmount
 * (and StrictMode's double-invoked effects).
 */
export function useLoadDeals(): void {
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const store = useDealsStore.getState()

    async function load() {
      store.loadStarted()
      try {
        store.ownersReceived(await dealService.fetchOwners(signal))

        let cursor: string | null = null
        let pages = 0
        do {
          const page = await dealService.fetchPage({ cursor, signal })
          store.pageReceived(page.items, page.total)
          cursor = page.nextCursor
          pages++
          // Show something right away, then refresh the snapshot every few pages.
          if (pages === 1 || pages % 6 === 0) useDealsStore.getState().rebuildView()
          if (cursor !== null) await yieldToBrowser()
        } while (cursor !== null)

        store.loadFinished()
      } catch (error) {
        if (!isAbortError(error)) {
          store.loadFailed(error instanceof Error ? error.message : 'Failed to load deals')
        }
      }
    }

    void load()
    return () => controller.abort()
  }, [])
}
