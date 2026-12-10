import type { Deal, DealId, DealOwner } from './deal'

export interface Page<T> {
  readonly items: readonly T[]
  /** `null` when there are no more pages. */
  readonly nextCursor: string | null
  readonly total: number
}

export type DealsPage = Page<Deal>

export interface FetchDealsParams {
  readonly cursor?: string | null
  readonly limit?: number
  readonly signal?: AbortSignal
}

export interface ApiErrorBody {
  readonly message: string
  readonly code?: string
}

export type LoadStatus = 'idle' | 'loading' | 'success' | 'error'
export type OwnersResponse = readonly DealOwner[]

/* ------------------------------- bulk saves ------------------------------- */

/** One deal in a save request, with the version the user last saw. */
export interface BulkUpdateItem {
  readonly id: DealId
  readonly expectedVersion: number
}

/** Each deal succeeds or fails on its own, so a bulk save can partly succeed. */
export type BulkItemResult =
  | { readonly id: DealId; readonly status: 'ok'; readonly deal: Deal }
  | {
      readonly id: DealId
      readonly status: 'conflict'
      readonly current: Deal
      readonly modifiedBy?: string
    }
  | { readonly id: DealId; readonly status: 'error'; readonly message: string }

/* --------------------------- teammates' changes --------------------------- */

export interface DealChangeEvent {
  readonly type: 'deal.updated'
  readonly deal: Deal
  readonly actorName: string
}

export type DealChangeListener = (events: readonly DealChangeEvent[]) => void
