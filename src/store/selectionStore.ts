import { create } from 'zustand'
import type { DealId, DealStage } from '@/domain'
import { useDealsStore } from './dealsStore'

/**
 * Selection for up to 50,000 deals without materialising 50,000 ids:
 *  - `ids`:         explicit set (click, Space, Shift+range)
 *  - `allMatching`: "everything in the current list" minus `excluded`
 */
interface SelectionState {
  readonly mode: 'ids' | 'allMatching'
  readonly ids: ReadonlySet<DealId>
  readonly excluded: ReadonlySet<DealId>
  readonly anchor: number | null
  /** Large move waiting for the user's confirmation. */
  readonly pendingMove: DealStage | null
  /** Last row that had focus – the target of a move when nothing is selected. */
  readonly focusedId: DealId | null

  toggle: (id: DealId, index: number) => void
  extendTo: (index: number) => void
  selectAllMatching: () => void
  clear: () => void
  setPendingMove: (stage: DealStage | null) => void
  setFocused: (id: DealId) => void
}

export const useSelectionStore = create<SelectionState>()((set) => ({
  mode: 'ids',
  ids: new Set(),
  excluded: new Set(),
  anchor: null,
  pendingMove: null,
  focusedId: null,

  toggle: (id, index) =>
    set((s) => {
      const selected = isSelected(s, id)
      if (s.mode === 'allMatching') {
        const excluded = new Set(s.excluded)
        if (selected) excluded.add(id)
        else excluded.delete(id)
        return { excluded, anchor: index }
      }
      const ids = new Set(s.ids)
      if (selected) ids.delete(id)
      else ids.add(id)
      return { ids, anchor: index }
    }),

  /** Shift+click / Shift+Arrow: select everything between the anchor and `index`. */
  extendTo: (index) =>
    set((s) => {
      const { viewIds } = useDealsStore.getState()
      const from = s.anchor ?? index
      const [lo, hi] = from < index ? [from, index] : [index, from]
      const range = viewIds.slice(lo, hi + 1)
      if (s.mode === 'allMatching') {
        const excluded = new Set(s.excluded)
        for (const id of range) excluded.delete(id)
        return { excluded, anchor: from }
      }
      const ids = new Set(s.ids)
      for (const id of range) ids.add(id)
      return { ids, anchor: from }
    }),

  selectAllMatching: () => set({ mode: 'allMatching', ids: new Set(), excluded: new Set(), pendingMove: null }),

  clear: () => set({ mode: 'ids', ids: new Set(), excluded: new Set(), anchor: null, pendingMove: null }),

  setPendingMove: (pendingMove) => set({ pendingMove }),
  setFocused: (focusedId) => set({ focusedId }),
}))

type SelectionData = Pick<SelectionState, 'mode' | 'ids' | 'excluded'>

export function isSelected(s: SelectionData, id: DealId): boolean {
  return s.mode === 'allMatching' ? !s.excluded.has(id) : s.ids.has(id)
}

export function selectedCount(s: SelectionData, viewLength: number): number {
  return s.mode === 'allMatching' ? Math.max(0, viewLength - s.excluded.size) : s.ids.size
}

/** Resolve to concrete ids against the current list. */
export function selectedIds(s: SelectionData, viewIds: readonly DealId[]): readonly DealId[] {
  return s.mode === 'allMatching' ? viewIds.filter((id) => !s.excluded.has(id)) : [...s.ids]
}
