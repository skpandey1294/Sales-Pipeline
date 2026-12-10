import { HEADER_HEIGHT } from '@/constants/pipeline'
import { toggleSort, type DealSort, type SortField } from '@/domain'

interface Column {
  readonly name: string
  readonly field?: SortField
}

// Columns: checkbox | Company | Amount | Owner | Stage | Why it is here | Status | Details
const COLUMNS: readonly Column[] = [
  { name: '' },
  { name: 'Company', field: 'name' },
  { name: 'Amount', field: 'value' },
  { name: 'Owner', field: 'ownerId' },
  { name: 'Stage' },
  { name: 'Why it is here' },
  { name: 'Status' },
  { name: 'Details' },
]

interface DealTableHeaderProps {
  readonly sort: DealSort
  readonly onSort: (sort: DealSort) => void
}

export function DealTableHeader({ sort, onSort }: DealTableHeaderProps) {
  return (
    <div role="row" aria-rowindex={1} className="row row--head" style={{ height: HEADER_HEIGHT }}>
      {COLUMNS.map((column) => {
        const active = column.field !== undefined && column.field === sort.field
        const ariaSort =
          column.field === undefined
            ? undefined
            : active
              ? sort.direction === 'asc' ? 'ascending' : 'descending'
              : 'none'
        return (
          <div key={column.name || 'select'} role="columnheader" className="cell" aria-sort={ariaSort}>
            {column.field === undefined ? (
              column.name || <span className="sr-only">Select</span>
            ) : (
              <button
                type="button"
                className="cell__sort"
                onClick={() => onSort(toggleSort(sort, column.field as SortField))}
              >
                {column.name}
                {active && <span aria-hidden="true">{sort.direction === 'asc' ? ' ↑' : ' ↓'}</span>}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
