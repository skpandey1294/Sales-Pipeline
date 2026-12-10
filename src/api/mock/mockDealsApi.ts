import type {
  BulkItemResult,
  BulkUpdateItem,
  Deal,
  DealChangeListener,
  DealOwner,
  DealsPage,
  FetchDealsParams,
  UpdateDealInput,
} from '@/domain'
import { addChangeListener, changeListenerCount } from './changeFeed'
import { commitChange, getDatabase } from './database'
import { simulateNetwork } from './network'
import { simulationStore } from './simulationStore'
import { startTeammates, stopTeammates, teammateEditDeal } from './teammateSimulator'

const MAX_PAGE_SIZE = 5_000

export async function mockFetchDealsPage({
  cursor,
  limit = 1_000,
  signal,
}: FetchDealsParams): Promise<DealsPage> {
  const size = Math.min(Math.max(1, limit), MAX_PAGE_SIZE)
  await simulateNetwork({ signal, records: size, kind: 'read' })

  // Read AFTER the delay, like a real server: teammates may have changed
  // deals while this request was in flight.
  const { deals } = getDatabase()
  const start = cursor ? Number.parseInt(cursor, 10) : 0
  const end = Math.min(start + size, deals.length)
  return {
    items: deals.slice(start, end),
    nextCursor: end < deals.length ? String(end) : null,
    total: deals.length,
  }
}

export async function mockFetchOwners(signal?: AbortSignal): Promise<readonly DealOwner[]> {
  await simulateNetwork({ signal, records: 40, kind: 'read' })
  return getDatabase().owners
}

/**
 * Save the same patch to many deals (one deal is just a list of one).
 *
 *  - The whole request can fail with 503 (`writeFailureRate`): the caller
 *    gets a rejected promise and NOTHING was applied.
 *  - Otherwise every deal succeeds or fails on its own:
 *      conflict - the deal's version moved on (a teammate got there first)
 *      error    - rejected by the server (`bulkItemFailureRate`, bulk only)
 */
export async function mockBulkUpdate(
  items: readonly BulkUpdateItem[],
  patch: UpdateDealInput,
  reason?: string,
  signal?: AbortSignal,
): Promise<readonly BulkItemResult[]> {
  simulationStore.bump({ saveRequests: 1 })

  try {
    await simulateNetwork({ signal, records: items.length, kind: 'write' })
  } catch (error) {
    if (!(error instanceof DOMException)) simulationStore.bump({ saveFailures: 1 })
    throw error
  }

  // ---- the request has now "reached the server" ----
  const db = getDatabase()
  const cfg = simulationStore.getConfig()

  // A teammate's edit to one of these deals lands just before ours is processed.
  if (items.length > 0 && Math.random() < cfg.conflictRate) {
    const victim = items[Math.floor(Math.random() * items.length)]
    if (victim) teammateEditDeal(victim.id)
  }

  const bulk = items.length > 1
  const results: BulkItemResult[] = []
  let conflicts = 0

  for (const { id, expectedVersion } of items) {
    const index = db.indexById.get(id)
    const existing = index === undefined ? undefined : db.deals[index]
    if (index === undefined || existing === undefined) {
      results.push({ id, status: 'error', message: 'Deal not found' })
    } else if (existing.version !== expectedVersion) {
      conflicts++
      results.push({
        id,
        status: 'conflict',
        current: existing,
        modifiedBy: db.lastModifiedBy.get(id),
      })
    } else if (bulk && Math.random() < cfg.bulkItemFailureRate) {
      results.push({ id, status: 'error', message: 'Rejected by server (simulated)' })
    } else {
      const deal: Deal = commitChange(db, index, patch, 'You', reason)
      results.push({ id, status: 'ok', deal })
    }
  }

  simulationStore.bump({
    conflicts,
    saveSuccesses: results.filter((r) => r.status === 'ok').length,
  })
  return results
}

/** Live feed of teammates' changes; background editing runs only while subscribed. */
export function mockSubscribeToChanges(listener: DealChangeListener): () => void {
  const remove = addChangeListener(listener)
  startTeammates()
  return () => {
    remove()
    if (changeListenerCount() === 0) stopTeammates()
  }
}
