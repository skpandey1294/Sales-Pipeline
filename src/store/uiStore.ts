import { create } from 'zustand'
import type { DealId } from '@/domain'

interface UiState {
  readonly helpOpen: boolean
  readonly detailsId: DealId | null
  readonly detailsIndex: number | null
  readonly pendingUpdatesOpen: boolean
  readonly devControlsOpen: boolean

  readonly setHelpOpen: (open: boolean) => void
  readonly openDetails: (id: DealId, index: number) => void
  readonly closeDetails: () => void
  readonly setPendingUpdatesOpen: (open: boolean) => void
  readonly setDevControlsOpen: (open: boolean) => void
  /** Close every floating overlay without touching the details panel. */
  readonly closeAllOverlays: () => void
}

export const useUiStore = create<UiState>()((set) => ({
  helpOpen: false,
  detailsId: null,
  detailsIndex: null,
  pendingUpdatesOpen: false,
  devControlsOpen: false,

  // Each opener clears the other two overlays so only one is ever on screen.
  setHelpOpen: (helpOpen) => set(
    helpOpen
      ? { helpOpen: true, pendingUpdatesOpen: false, devControlsOpen: false }
      : { helpOpen: false }
  ),

  openDetails: (detailsId, detailsIndex) => set({
    detailsId,
    detailsIndex,
    helpOpen: false,
    pendingUpdatesOpen: false,
    devControlsOpen: false,
  }),

  closeDetails: () => set({ detailsId: null, detailsIndex: null }),

  setPendingUpdatesOpen: (open) => set(
    open
      ? { pendingUpdatesOpen: true, helpOpen: false, devControlsOpen: false }
      : { pendingUpdatesOpen: false }
  ),

  setDevControlsOpen: (open) => set(
    open
      ? { devControlsOpen: true, helpOpen: false, pendingUpdatesOpen: false }
      : { devControlsOpen: false }
  ),

  closeAllOverlays: () => set({ helpOpen: false, pendingUpdatesOpen: false, devControlsOpen: false }),
}))
