import { useEffect, useMemo, useRef } from 'react'
import { describeMoveConfirm, type MoveConfirmView } from '@/domain'
import { confirmPendingMove } from '@/store/actions'
import { useDealsStore } from '@/store/dealsStore'
import { selectedIds, useSelectionStore } from '@/store/selectionStore'
import { useUiStore } from '@/store/uiStore'

/**
 * Backs the native <dialog> that confirms a large bulk move. Builds the
 * breakdown once per pending move (one pass over the selected ids), and
 * keeps the dialog's open/closed state in sync with `pendingMove`.
 */
export function useConfirmMove() {
  const pendingMove = useSelectionStore((s) => s.pendingMove)
  const mode = useSelectionStore((s) => s.mode)
  const idsSet = useSelectionStore((s) => s.ids)
  const excluded = useSelectionStore((s) => s.excluded)
  const viewIds = useDealsStore((s) => s.viewIds)
  const byId = useDealsStore((s) => s.byId)

  const dialogRef = useRef<HTMLDialogElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (pendingMove !== null && !dialog.open) {
      useUiStore.getState().closeAllOverlays()
      dialog.showModal()
    }
    if (pendingMove === null && dialog.open) dialog.close()
  }, [pendingMove])

  // Put focus on the safe choice as soon as the dialog opens (Enter confirms).
  useEffect(() => {
    if (pendingMove !== null) confirmRef.current?.focus()
  }, [pendingMove])

  const view: MoveConfirmView | null = useMemo(() => {
    if (pendingMove === null) return null
    const ids = selectedIds({ mode, ids: idsSet, excluded }, viewIds)
    return describeMoveConfirm(ids, byId, pendingMove)
  }, [pendingMove, mode, idsSet, excluded, viewIds, byId])

  const cancel = () => useSelectionStore.getState().setPendingMove(null)

  return {
    view,
    dialogRef,
    confirmRef,
    onConfirm: () => confirmPendingMove(),
    onCancel: cancel,
    // Fires on Esc too (the browser's own default action) - keeps state in sync either way.
    onClose: cancel,
  }
}
