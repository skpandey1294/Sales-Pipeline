import { useId, type ChangeEvent } from 'react'
import { QUIET_SELECT_ID } from '@/constants/pipeline'
import {
  isSortField,
  QUIET_DAYS_LABELS,
  QUIET_DAYS_OPTIONS,
  SORT_LABELS,
  VIEW_HINTS,
  type DealFilters,
  type OwnerId,
  type SortField,
} from '@/domain'
import { useDealsStore } from '@/store/dealsStore'
import { formatCount } from '@/utils/format'

/** Filter controls: owner, quiet-for, sort field/direction, reset. */
export function Toolbar() {
  const filters = useDealsStore((s) => s.filters)
  const sort = useDealsStore((s) => s.sort)
  const owners = useDealsStore((s) => s.owners)
  const ownerIds = useDealsStore((s) => s.ownerIds)
  const status = useDealsStore((s) => s.status)
  const loaded = useDealsStore((s) => s.loadedCount)
  const shown = useDealsStore((s) => s.viewIds.length)
  const { setFilters, setSort, resetFilters } = useDealsStore.getState()

  const ownerSelectId = useId()
  const sortSelectId = useId()

  const ascending = sort.direction === 'asc'

  return (
    <form
      role="search"
      aria-label="Filter and sort deals"
      className="toolbar"
      onSubmit={(e) => e.preventDefault()}
    >
      <span className="toolbar__hint">{VIEW_HINTS[filters.view]}</span>
      {status === 'success' && (
        <span className="toolbar__count">
          Showing {formatCount(shown)} of {formatCount(loaded)}
        </span>
      )}
      {status === 'loading' && (
        <span className="toolbar__count" aria-hidden="true">
          Loading {formatCount(loaded)} of …
        </span>
      )}

      <div className="field">
        <label htmlFor={ownerSelectId}>Owner</label>
        <select
          id={ownerSelectId}
          value={filters.ownerId ?? ''}
          onChange={(e: ChangeEvent<HTMLSelectElement>) =>
            setFilters({ ownerId: e.target.value === '' ? null : (e.target.value as OwnerId) })
          }
        >
          <option value="">All</option>
          {ownerIds.map((id) => (
            <option key={id} value={id}>{owners[id]?.name}</option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor={QUIET_SELECT_ID}>Quiet for</label>
        <select
          id={QUIET_SELECT_ID}
          value={filters.quietDays}
          onChange={(e) =>
            setFilters({ quietDays: Number(e.target.value) as DealFilters['quietDays'] })
          }
        >
          {QUIET_DAYS_OPTIONS.map((days) => (
            <option key={days} value={days}>{QUIET_DAYS_LABELS[days]}</option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor={sortSelectId}>Sort</label>
        <select
          id={sortSelectId}
          value={sort.field}
          onChange={(e) => {
            if (isSortField(e.target.value)) setSort({ ...sort, field: e.target.value as SortField })
          }}
        >
          {(Object.keys(SORT_LABELS) as SortField[]).map((field) => (
            <option key={field} value={field}>{SORT_LABELS[field]}</option>
          ))}
        </select>
      </div>

      <button
        type="button"
        aria-label={`Sort direction: ${ascending ? 'ascending' : 'descending'}. Activate to switch.`}
        onClick={() => setSort({ ...sort, direction: ascending ? 'desc' : 'asc' })}
      >
        <span aria-hidden="true">{ascending ? '↑ Asc' : '↓ Desc'}</span>
      </button>

      <button
        type="button"
        onClick={() => resetFilters()}
      >
        Reset filters
      </button>
    </form>
  )
}
