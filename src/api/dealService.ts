import { DEALS_PAGE_SIZE } from '@/constants/pipeline'
import type {
  BulkItemResult,
  BulkUpdateItem,
  DealChangeEvent,
  DealChangeListener,
  DealHistoryEntry,
  DealId,
  DealOwner,
  DealsPage,
  FetchDealsParams,
  UpdateDealInput,
} from '@/domain'
import { BASE_URL, request } from './apiClient'
import {
  mockBulkUpdate,
  mockFetchDealsPage,
  mockFetchOwners,
  mockSubscribeToChanges,
} from './mock/mockDealsApi'
import { mockFetchHistory } from './mock/mockHistoryApi'
import { withRetry } from './retry'

// The fake backend is on unless explicitly disabled: VITE_USE_MOCK_API=false
export const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'

export const dealService = {
  /** Reads are idempotent, so transient failures are retried with backoff. */
  fetchPage({ cursor, limit = DEALS_PAGE_SIZE, signal }: FetchDealsParams = {}): Promise<DealsPage> {
    return withRetry(
      () =>
        USE_MOCK
          ? mockFetchDealsPage({ cursor, limit, signal })
          : request<DealsPage>('/deals', { query: { cursor, limit }, signal }),
      { signal },
    )
  },

  fetchOwners(signal?: AbortSignal): Promise<readonly DealOwner[]> {
    return withRetry(
      () =>
        USE_MOCK
          ? mockFetchOwners(signal)
          : request<readonly DealOwner[]>('/owners', { signal }),
      { signal },
    )
  },

  /**
   * Save one patch to one or many deals. NOT retried automatically: the user
   * decides (Retry in the saves tray). Each item carries the version the user
   * saw, so concurrent edits come back as `conflict` instead of being lost.
   */
  bulkUpdate(
    items: readonly BulkUpdateItem[],
    patch: UpdateDealInput,
    reason?: string,
    signal?: AbortSignal,
  ): Promise<readonly BulkItemResult[]> {
    if (USE_MOCK) return mockBulkUpdate(items, patch, reason, signal)
    return request<readonly BulkItemResult[]>('/deals/bulk', {
      method: 'POST',
      body: { items, patch, reason },
      signal,
    })
  },

  /** A deal's stage-change history, newest first. Read, so it's retried on failure. */
  fetchHistory(id: DealId, signal?: AbortSignal): Promise<readonly DealHistoryEntry[]> {
    return withRetry(
      () =>
        USE_MOCK
          ? mockFetchHistory(id, signal)
          : request<readonly DealHistoryEntry[]>(`/deals/${id}/history`, { signal }),
      { signal },
    )
  },

  /** Subscribe to teammates' changes. Returns an unsubscribe function. */
  subscribeToChanges(listener: DealChangeListener): () => void {
    if (USE_MOCK) return mockSubscribeToChanges(listener)
    const source = new EventSource(`${BASE_URL}/deals/stream`)
    source.onmessage = (m: MessageEvent<string>) =>
      listener(JSON.parse(m.data) as readonly DealChangeEvent[])
    return () => source.close()
  },
}
