import { STAGE_LABELS } from './deal'
import type { DealHistoryEntry } from './history'

/** One history-entry row, ready to render: the hook supplies data, this supplies words. */
export interface HistoryRow {
  readonly key: string
  readonly actorName: string
  readonly at: DealHistoryEntry['at']
  readonly text: string
  readonly reason: string | null
}

/** Stage-change text for a deal's history, in the order `fetchHistory` returns it (newest first). */
export function describeHistory(entries: readonly DealHistoryEntry[]): readonly HistoryRow[] {
  return entries.map((entry, i) => ({
    key: `${entry.dealId}-${entry.at}-${i}`,
    actorName: entry.actorName,
    at: entry.at,
    text: `${STAGE_LABELS[entry.from]} → ${STAGE_LABELS[entry.to]}`,
    reason: entry.reason ?? null,
  }))
}
