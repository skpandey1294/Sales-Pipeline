import { BULK_CONFIRM_THRESHOLD } from '@/constants/pipeline'
import type { DealId, DealStage } from '@/domain'
import { announce } from '@/lib/announcer'
import { useDealsStore } from './dealsStore'
import { selectedCount, selectedIds, useSelectionStore } from './selectionStore'

/** What a "move" applies to: the selection if there is one, else the focused deal. */
function targetIds(focusedId: DealId | undefined): readonly DealId[] {
  const { viewIds } = useDealsStore.getState()
  const sel = useSelectionStore.getState()
  if (selectedCount(sel, viewIds.length) > 0) return selectedIds(sel, viewIds)
  const fallback = focusedId ?? sel.focusedId
  return fallback ? [fallback] : []
}

/**
 * Single entry point for "move to stage" from the mouse OR keyboard.
 * Large moves ask for confirmation first; everything else goes straight through.
 */
export function requestMove(stage: DealStage, focusedId?: DealId): void {
  const ids = targetIds(focusedId)
  if (ids.length === 0) {
    announce('Select or focus a deal first')
    return
  }
  if (ids.length > BULK_CONFIRM_THRESHOLD) {
    useSelectionStore.getState().setPendingMove(stage)
    return
  }
  void executeMove(stage, ids)
}

export function confirmPendingMove(focusedId?: DealId): void {
  const sel = useSelectionStore.getState()
  if (sel.pendingMove === null) return
  const stage = sel.pendingMove
  sel.setPendingMove(null)
  void executeMove(stage, targetIds(focusedId))
}

async function executeMove(stage: DealStage, ids: readonly DealId[]): Promise<void> {
  const bulk = ids.length > 1
  if (bulk) useSelectionStore.getState().clear()
  // Bulk moves rebuild the list afterwards so moved deals leave the view;
  // a single move leaves its row in place (dimmed) until Refresh.
  await useDealsStore.getState().moveDeals(ids, stage, { rebuild: bulk })
}
