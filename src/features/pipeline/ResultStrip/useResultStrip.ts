import { useEffect, useState } from 'react'
import { describeNotice, describeOperation, type StripView } from '@/domain/resultStrip'
import { useDealsStore } from '@/store/dealsStore'

/** A finished, successful move (or an informational notice) hides itself after this long. */
const AUTO_HIDE_MS = 8_000

/**
 * Picks whichever happened most recently – the latest move, or a notice for
 * one that never ran – and turns it into words + action flags for the view.
 * Auto-hides a success or a notice after a few seconds, unless the mouse is
 * over the strip or a button in it has focus.
 */
export function useResultStrip() {
  const ops = useDealsStore((s) => s.ops)
  const skipNotice = useDealsStore((s) => s.skipNotice)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)

  const op = ops[ops.length - 1] ?? null
  const showingNotice = skipNotice !== null && (op === null || skipNotice.id > op.id)
  const view: StripView | null = showingNotice
    ? describeNotice(skipNotice.message)
    : op
      ? describeOperation(op)
      : null

  const dismiss = () => {
    const store = useDealsStore.getState()
    if (showingNotice) store.clearSkipNotice()
    else if (op) store.dismissOp(op.id)
  }

  const autoHides = view !== null && (view.tone === 'success' || view.tone === 'info')
  // Identifies which notice/op is on screen, so a timer scheduled for one never fires for the next.
  const key = showingNotice ? `n${skipNotice.id}` : op ? `o${op.id}` : null
  const dismissingNotice = showingNotice
  const dismissingOpId = op?.id ?? null

  useEffect(() => {
    if (!autoHides || hovered || focused || key === null) return
    const timer = setTimeout(() => {
      const store = useDealsStore.getState()
      if (dismissingNotice) store.clearSkipNotice()
      else if (dismissingOpId !== null) store.dismissOp(dismissingOpId)
    }, AUTO_HIDE_MS)
    return () => clearTimeout(timer)
  }, [key, hovered, focused, autoHides, dismissingNotice, dismissingOpId])

  return {
    view,
    onMouseEnter: () => setHovered(true),
    onMouseLeave: () => setHovered(false),
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    onUndo: () => op && void useDealsStore.getState().undoOp(op.id),
    onRetry: () => op && void useDealsStore.getState().retryOp(op.id),
    onDiscard: () => op && useDealsStore.getState().discardOp(op.id),
    onShowFailed: () => op && useDealsStore.getState().setOnlyIds([...op.failedIds, ...op.conflictIds]),
    onDismiss: dismiss,
  }
}
