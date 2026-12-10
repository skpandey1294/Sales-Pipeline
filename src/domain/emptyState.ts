import { activeFilterLabels } from './filterSummary'
import type { DealFilters } from './deal'

/** What the empty table should say, decided once so the view only renders it. */
export type EmptyStateKind =
  | { readonly kind: 'filtered'; readonly labels: readonly string[] }
  | { readonly kind: 'today' }
  | { readonly kind: 'view' }

/**
 * A filter besides the tab wins over the tab's own empty message: a user who
 * searched or picked an owner should see what they filtered for, not a
 * "nothing today" message that reads as if the filter weren't there.
 */
export function emptyStateKind(filters: DealFilters, ownerName: string | null): EmptyStateKind {
  const labels = activeFilterLabels(filters, ownerName)
  if (labels.length > 0) return { kind: 'filtered', labels }
  return filters.view === 'today' ? { kind: 'today' } : { kind: 'view' }
}
