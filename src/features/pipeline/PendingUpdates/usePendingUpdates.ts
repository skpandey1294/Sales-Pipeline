import { countLeavingView, describePendingUpdates, VIEW_LABELS, type PendingUpdateRow } from '@/domain'
import { useDealsStore } from '@/store/dealsStore'
import { useUiStore } from '@/store/uiStore'

/**
 * Backs the header pill: how many teammate edits are waiting, and (only
 * while the list is open, so this never costs anything while it's closed)
 * who changed what and how many visible deals would leave the view.
 */
export function usePendingUpdates() {
  const pendingRemote = useDealsStore((s) => s.pendingRemote)
  const pendingCount = useDealsStore((s) => s.pendingCount)
  const byId = useDealsStore((s) => s.byId)
  const viewIds = useDealsStore((s) => s.viewIds)
  const filters = useDealsStore((s) => s.filters)
  const viewNow = useDealsStore((s) => s.viewNow)
  const open = useUiStore((s) => s.pendingUpdatesOpen)

  const rows: readonly PendingUpdateRow[] = open ? describePendingUpdates(byId, pendingRemote) : []
  const leavingCount = open ? countLeavingView(pendingRemote, viewIds, filters, viewNow) : 0

  return {
    pendingCount,
    open,
    rows,
    leavingCount,
    viewLabel: VIEW_LABELS[filters.view],
    onToggle: () => useUiStore.getState().setPendingUpdatesOpen(!open),
    onClose: () => useUiStore.getState().setPendingUpdatesOpen(false),
    onApply: () => {
      useDealsStore.getState().applyPendingRemote()
      useUiStore.getState().setPendingUpdatesOpen(false)
    },
    onNotNow: () => useUiStore.getState().setPendingUpdatesOpen(false),
  }
}
