import { useCallback, useMemo } from 'react'
import { VirtualList } from '@/components/common/VirtualList'
import type { VirtualItemMeta } from '@/components/common/virtualItem'
import { GRID_ID, HEADER_HEIGHT, HELP_ID, ROW_HEIGHT } from '@/constants/pipeline'
import { type DealId } from '@/domain'
import { startOfDay } from '@/domain/priority'
import { createMatcher } from '@/domain/query'
import { useDealsStore } from '@/store/dealsStore'
import { selectedCount, useSelectionStore } from '@/store/selectionStore'
import { DealRow } from './DealRow'
import { DealTableHeader } from './DealTableHeader'
import { TableEmptyState } from './TableEmptyState'
import { TableSkeleton } from './TableSkeleton'

const getKey = (id: DealId): string => id

export function DealTable() {
  const viewIds = useDealsStore((s) => s.viewIds)
  const filters = useDealsStore((s) => s.filters)
  const viewNow = useDealsStore((s) => s.viewNow)
  const status = useDealsStore((s) => s.status)
  const sort = useDealsStore((s) => s.sort)
  const setSort = useDealsStore((s) => s.setSort)
  const ownerName = useDealsStore((s) => (filters.ownerId ? s.owners[filters.ownerId]?.name : undefined))
  const multiSelected = useSelectionStore((s) => selectedCount(s, viewIds.length) > 1)

  const matcher = useMemo(() => createMatcher(filters, viewNow), [filters, viewNow])
  const today = startOfDay(viewNow)

  const renderRow = useCallback(
    (id: DealId, meta: VirtualItemMeta) => (
      <DealRow
        id={id}
        index={meta.index}
        setSize={meta.setSize}
        tabIndex={meta.tabIndex}
        matcher={matcher}
        today={today}
        multiSelected={multiSelected}
      />
    ),
    [matcher, today, multiSelected],
  )

  // Shift+Arrow extends the selection from the anchor row to the new row.
  const onNavigate = useCallback(
    (from: number, to: number, shift: boolean) => {
      if (!shift) return
      const selection = useSelectionStore.getState()
      const start = viewIds[from]
      if (selection.anchor === null && start !== undefined) selection.toggle(start, from)
      useSelectionStore.getState().extendTo(to)
    },
    [viewIds],
  )

  const header = <DealTableHeader sort={sort} onSort={setSort} />

  return (
    <VirtualList
      id={GRID_ID}
      className="table"
      role="grid"
      label="Deals"
      describedBy={HELP_ID}
      multiselectable
      ariaRowCount={viewIds.length + 1}
      items={viewIds}
      itemHeight={ROW_HEIGHT}
      header={header}
      headerHeight={HEADER_HEIGHT}
      getKey={getKey}
      renderItem={renderRow}
      onNavigate={onNavigate}
      emptyState={
        status === 'loading' ? (
          <TableSkeleton />
        ) : (
          <TableEmptyState filters={filters} ownerName={ownerName ?? null} />
        )
      }
    />
  )
}
