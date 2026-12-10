import type { DealId, DealStage } from './deal'

/** One deal's move inside an operation. */
export interface Move {
  readonly id: DealId
  readonly from: DealStage
  readonly to: DealStage
}

export type OpStatus = 'saving' | 'done' | 'failed' | 'discarded'

/**
 * One user action (a single move, a bulk move, or an undo). Keeping the
 * history of what we tried, and what happened to each deal, is what lets the
 * UI say honestly: "412 saved, 3 failed. Retry?" `to` is null when the
 * moves target different stages (a bulk undo can send deals back to several
 * different original stages).
 */
export interface Operation {
  readonly id: number
  readonly to: DealStage | null
  /** The single deal's name, snapshotted at the time of the move; null for a bulk move. */
  readonly dealName: string | null
  readonly moves: readonly Move[]
  readonly status: OpStatus
  /** Deals whose save has finished (any outcome). */
  readonly settled: number
  readonly savedIds: readonly DealId[]
  readonly failedIds: readonly DealId[]
  readonly conflictIds: readonly DealId[]
  /** Last failure reason, kept for debugging; not shown in the UI. */
  readonly error: string | null
}

export type RowOutcome = 'saving' | 'failed' | 'conflict'

/** What a row's own last move did, and where it was headed. */
export interface RowState {
  readonly status: RowOutcome
  readonly to: DealStage
}
