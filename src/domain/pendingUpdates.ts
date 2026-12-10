import type { Deal, DealFilters, DealId, ISODate, ISODateTime } from './deal'
import { STAGE_LABELS } from './deal'
import { createMatcher } from './query'

/** One teammate edit, held until the user presses Apply. */
export interface PendingItem {
  readonly deal: Deal
  readonly actorName: string
}

export type PendingFieldChange =
  | { readonly field: 'stage'; readonly label: string }
  | { readonly field: 'value'; readonly to: number }
  | { readonly field: 'expectedCloseDate'; readonly to: ISODate }

/** Who changed what on one deal, for the "teammate updates" list. */
export interface PendingUpdateRow {
  readonly id: DealId
  readonly dealName: string
  readonly actorName: string
  readonly changedAt: ISODateTime
  readonly changes: readonly PendingFieldChange[]
}

/** Who last patched a deal at Apply time, for the row's "<Name> moved this". */
export interface RemoteTouch {
  readonly actorName: string
  readonly at: ISODateTime
}

function fieldChanges(before: Deal | undefined, after: Deal): PendingFieldChange[] {
  const changes: PendingFieldChange[] = []
  if (before === undefined || before.stage !== after.stage) {
    changes.push({ field: 'stage', label: STAGE_LABELS[after.stage] })
  }
  if (before === undefined || before.value !== after.value) {
    changes.push({ field: 'value', to: after.value })
  }
  if (before === undefined || before.expectedCloseDate !== after.expectedCloseDate) {
    changes.push({ field: 'expectedCloseDate', to: after.expectedCloseDate })
  }
  return changes
}

/** One row per pending deal: who changed it, which deal, what changed, when. */
export function describePendingUpdates(
  byId: Readonly<Record<DealId, Deal>>,
  pending: ReadonlyMap<DealId, PendingItem>,
): readonly PendingUpdateRow[] {
  const rows: PendingUpdateRow[] = []
  for (const [id, { deal, actorName }] of pending) {
    rows.push({
      id,
      dealName: deal.name,
      actorName,
      changedAt: deal.updatedAt,
      changes: fieldChanges(byId[id], deal),
    })
  }
  return rows
}

/**
 * How many currently visible deals would drop out of the view if the
 * pending updates were applied right now. One pass over the pending items
 * only (never the whole table), so this stays cheap at any pending size.
 */
export function countLeavingView(
  pending: ReadonlyMap<DealId, PendingItem>,
  viewIds: readonly DealId[],
  filters: DealFilters,
  viewNow: number,
): number {
  const visible = new Set(viewIds)
  const matches = createMatcher(filters, viewNow)
  let leaving = 0
  for (const [id, { deal }] of pending) {
    if (visible.has(id) && !matches(deal)) leaving++
  }
  return leaving
}
