import { useEffect, useState } from 'react'
import { SEARCH_ID } from '@/constants/pipeline'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useDealsStore } from '@/store/dealsStore'
import { useSelectionStore } from '@/store/selectionStore'

/** Search input with debounce — lives in the page header. */
export function HeaderSearchBox() {
  const initialSearch = useDealsStore((s) => s.filters.search)
  const [text, setText] = useState(initialSearch)
  const debounced = useDebouncedValue(text, 250)

  useEffect(() => {
    if (debounced !== useDealsStore.getState().filters.search) {
      useDealsStore.getState().setFilters({ search: debounced })
    }
  }, [debounced])

  return (
    <div className="header-search">
      <span className="header-search__icon" aria-hidden="true">
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="6.5" cy="6.5" r="5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </span>
      <input
        id={SEARCH_ID}
        type="search"
        className="header-search__input"
        autoComplete="off"
        placeholder="Search company or owner"
        aria-label="Search deals"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Escape') {
            e.preventDefault()
            const grid = document.querySelector<HTMLElement>('[role="grid"]')
            if (!grid) return
            // Focus the previously focused deal's row, or the first visible row.
            const { focusedId } = useSelectionStore.getState()
            const { viewIds } = useDealsStore.getState()
            const prevIdx = focusedId != null ? viewIds.indexOf(focusedId) : -1
            const targetIdx = prevIdx >= 0 ? prevIdx : 0
            const row =
              grid.querySelector<HTMLElement>(`[data-vl-index="${targetIdx}"]`) ??
              grid.querySelector<HTMLElement>('[data-vl-index="0"]')
            if (row) row.focus()
            else grid.focus()
          }
        }}
      />
      <kbd className="header-search__kbd">/</kbd>
    </div>
  )
}
