import type { DealHistoryEntry, DealId } from '@/domain'
import { getDatabase, historyFor } from './database'
import { simulateNetwork } from './network'

/** A deal's stage-change history, newest first, with a simulated read delay. */
export async function mockFetchHistory(
  id: DealId,
  signal?: AbortSignal,
): Promise<readonly DealHistoryEntry[]> {
  await simulateNetwork({ signal, records: 1, kind: 'read' })
  return historyFor(getDatabase(), id)
}
