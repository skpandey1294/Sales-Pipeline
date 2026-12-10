import { DEAL_STAGES, STAGE_LABELS } from './deal'
import type { Deal, DealId, DealStage } from './deal'

export interface MoveConfirmRow {
  readonly stage: DealStage
  readonly text: string
}

/** What the confirm dialog should say for a pending bulk move. */
export interface MoveConfirmView {
  readonly title: string
  readonly rows: readonly MoveConfirmRow[]
  readonly skippedText: string | null
  readonly confirmLabel: string
  readonly total: number
}

/**
 * One pass over the selected ids: counts them by current stage, splitting
 * out deals already in `to` (left out of `total` - nothing moves for them).
 */
export function describeMoveConfirm(
  ids: readonly DealId[],
  byId: Readonly<Record<DealId, Deal>>,
  to: DealStage,
): MoveConfirmView {
  const counts = new Map<DealStage, number>()
  let alreadyCount = 0
  for (const id of ids) {
    const stage = byId[id]?.stage
    if (stage === undefined) continue
    if (stage === to) alreadyCount++
    else counts.set(stage, (counts.get(stage) ?? 0) + 1)
  }

  const rows = DEAL_STAGES
    .filter((stage) => stage !== to && counts.has(stage))
    .map((stage) => ({ stage, text: `${counts.get(stage)} from ${STAGE_LABELS[stage]}` }))
  const total = rows.reduce((sum, row) => sum + (counts.get(row.stage) ?? 0), 0)

  return {
    title: `Move ${total} deals to ${STAGE_LABELS[to]}?`,
    rows,
    skippedText: alreadyCount > 0 ? `Already in ${STAGE_LABELS[to]}, skipped (${alreadyCount})` : null,
    confirmLabel: `Move ${total} deals`,
    total,
  }
}
