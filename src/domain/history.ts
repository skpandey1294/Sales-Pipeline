import type { DealId, DealStage, ISODateTime } from './deal'

/** One stage change recorded for a deal; `fetchHistory` returns these newest first. */
export interface DealHistoryEntry {
  readonly dealId: DealId
  readonly actorName: string
  readonly at: ISODateTime
  readonly from: DealStage
  readonly to: DealStage
  readonly reason?: string
}
