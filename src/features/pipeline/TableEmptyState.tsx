import { DEFAULT_FILTERS, emptyStateKind, type DealFilters } from '@/domain'
import { useDealsStore } from '@/store/dealsStore'

interface TableEmptyStateProps {
  readonly filters: DealFilters
  readonly ownerName: string | null
}

/** Shown once loading has finished and the current view has no rows. */
export function TableEmptyState({ filters, ownerName }: TableEmptyStateProps) {
  const state = emptyStateKind(filters, ownerName)

  if (state.kind === 'filtered') {
    return (
      <div className="table__empty">
        <p>No deals match these filters.</p>
        <ul className="table__empty-filters">
          {state.labels.map((label) => <li key={label}>{label}</li>)}
        </ul>
        <button
          type="button"
          onClick={() => useDealsStore.getState().setFilters({ ...DEFAULT_FILTERS, view: filters.view })}
        >
          Clear filters
        </button>
      </div>
    )
  }

  if (state.kind === 'today') {
    return (
      <div className="table__empty">
        <p>Nothing to work on today.</p>
        <button type="button" onClick={() => useDealsStore.getState().setFilters({ view: 'all' })}>
          Show all deals
        </button>
      </div>
    )
  }

  return (
    <div className="table__empty">
      <p>No deals in this view.</p>
    </div>
  )
}
