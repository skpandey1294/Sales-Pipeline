import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { GRID_ID } from '@/constants/pipeline'
import { isDealStage } from '@/domain'
import { useDealsStore } from '@/store/dealsStore'
import { useUiStore } from '@/store/uiStore'
import { useDealHistory } from './useDealHistory'

/**
 * Backs the right-side Details panel: one deal's facts, its stage (through
 * `moveDeals`, with an optional reason) and its move history.
 */
export function useDealPanel() {
  const id = useUiStore((s) => s.detailsId)
  const index = useUiStore((s) => s.detailsIndex)
  const deal = useDealsStore((s) => (id ? s.byId[id] : undefined))
  const ownerName = useDealsStore((s) => (deal ? s.owners[deal.ownerId]?.name : undefined))
  const touchedBy = useDealsStore((s) => (id ? s.remoteTouched[id] : undefined))
  const history = useDealHistory(id)

  const [reason, setReason] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)

  // A new deal opened: clear the previous one's draft reason during render
  // (not in an effect), so there's one render, not a stale flash.
  const [openedFor, setOpenedFor] = useState(id)
  if (openedFor !== id) {
    setOpenedFor(id)
    setReason('')
  }

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (id !== null && !dialog.open) dialog.showModal()
    if (id === null && dialog.open) dialog.close()
  }, [id])

  const onStage = (event: ChangeEvent<HTMLSelectElement>) => {
    const next = event.target.value
    if (id !== null && isDealStage(next)) {
      void useDealsStore.getState().moveDeals([id], next, { reason: reason.trim() || undefined })
    }
  }

  const onClose = () => {
    useUiStore.getState().closeDetails()
    if (index !== null) {
      document.getElementById(GRID_ID)?.querySelector<HTMLElement>(`[data-vl-index="${index}"]`)?.focus()
    }
  }

  return { dialogRef, deal, ownerName: ownerName ?? null, touchedBy, reason, setReason, onStage, history, onClose }
}
