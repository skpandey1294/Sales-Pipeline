import { useEffect } from 'react'
import { MOVE_SELECT_ID, QUIET_SELECT_ID, SEARCH_ID } from '@/constants/pipeline'
import { DEAL_STAGES, type DealId } from '@/domain'
import { announce } from '@/lib/announcer'
import { requestMove } from '@/store/actions'
import { useDealsStore } from '@/store/dealsStore'
import { selectedCount, useSelectionStore } from '@/store/selectionStore'
import { useUiStore } from '@/store/uiStore'

function isTextControl(el: HTMLElement): boolean {
  return el.matches('input, textarea, select') || el.isContentEditable
}

/**
 * Everything you can do without a mouse. Row navigation (arrows, Home/End,
 * PageUp/Down, Shift+arrows) lives in `VirtualList`; this adds the rest:
 *
 *   Space select - Ctrl/Cmd+A select all matching - Esc clear/cancel
 *   1-7 move to stage - m move menu - z undo - r retry - / search - ? help
 *   g jump back to list - Enter/Esc in search returns to list
 *
 * Keys typed inside inputs/selects are never intercepted.
 */
export function useGridKeyboard(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || useUiStore.getState().helpOpen) return
      const target = event.target as HTMLElement
      if (isTextControl(target)) return

      const row = target.closest<HTMLElement>('[role="row"][data-vl-index]')
      const index = row ? Number(row.dataset.vlIndex) : null
      const deals = useDealsStore.getState()
      const selection = useSelectionStore.getState()
      const focusedId: DealId | undefined = index === null ? undefined : deals.viewIds[index]
      const plain = !event.ctrlKey && !event.metaKey && !event.altKey
      const key = event.key.toLowerCase()

      // --- Escape: cancel a pending confirmation, else clear the selection,
      // else dismiss a finished result strip (a success, or an informational notice)
      if (event.key === 'Escape') {
        if (selection.pendingMove !== null) selection.setPendingMove(null)
        else if (selectedCount(selection, deals.viewIds.length) > 0) {
          selection.clear()
          announce('Selection cleared')
        } else {
          deals.dismissLatest()
        }
        return
      }

      // --- Ctrl/Cmd + A, Ctrl/Cmd + Z
      if (event.ctrlKey || event.metaKey) {
        if (key === 'a' && row) {
          event.preventDefault()
          selection.selectAllMatching()
          announce(`All ${deals.viewIds.length} matching deals selected`)
        } else if (key === 'z' && !event.shiftKey) {
          event.preventDefault()
          undoLast()
        }
        return
      }

      // '?' must be checked before the !plain guard so keyboards where it
      // requires a modifier (e.g. AltGr layouts) still open the help dialog.
      if (event.key === '?') {
        event.preventDefault()
        useUiStore.getState().setHelpOpen(true)
        return
      }

      if (!plain) return

      // --- Space: toggle the focused row (buttons keep their own Space)
      if (event.key === ' ' && row && focusedId && target === row) {
        event.preventDefault()
        selection.toggle(focusedId, index as number)
        return
      }

      // --- Enter: open Details for the focused row (not while several rows are selected)
      if (event.key === 'Enter' && row && focusedId && target === row) {
        if (selectedCount(selection, deals.viewIds.length) <= 1) {
          event.preventDefault()
          useUiStore.getState().openDetails(focusedId, index as number)
        }
        return
      }

      if (event.key === '/') {
        event.preventDefault()
        document.getElementById(SEARCH_ID)?.focus()
      } else if (key === 'g') {
        event.preventDefault()
        document.querySelector<HTMLElement>('[role="grid"]')?.focus()
      } else if (key === 'm') {
        event.preventDefault()
        const el = document.getElementById(MOVE_SELECT_ID) as HTMLSelectElement | null
        if (el) {
          el.focus()
          try { el.showPicker() } catch { /* hidden element or older browser */ }
        }
      } else if (key === 'q') {
        event.preventDefault()
        document.getElementById(QUIET_SELECT_ID)?.focus()
      } else if (key === 'z') {
        undoLast()
      } else if (key === 'r') {
        void deals.retryAllFailed()
      } else if (key === 'd') {
        deals.discardAllFailed()
      } else if (/^[1-7]$/.test(event.key)) {
        const stage = DEAL_STAGES[Number(event.key) - 1]
        if (stage) requestMove(stage, focusedId)
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])
}

function undoLast(): void {
  const { ops, undoOp } = useDealsStore.getState()
  const last = [...ops].reverse().find((op) => op.status === 'done')
  if (last) void undoOp(last.id)
  else announce('Nothing to undo')
}
