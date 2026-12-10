import { QUIET_DAYS_LABELS, STAGE_LABELS, type DealFilters } from './deal'

/** Text for each filter narrowing the view beyond its default, for an empty-state message. */
export function activeFilterLabels(
  filters: DealFilters,
  ownerName: string | null,
): readonly string[] {
  const labels: string[] = []
  const search = filters.search.trim()
  if (search !== '') labels.push(`Search "${search}"`)
  if (filters.ownerId !== null) labels.push(`Owner: ${ownerName ?? 'Unknown'}`)
  if (filters.stage !== null) labels.push(`Stage: ${STAGE_LABELS[filters.stage]}`)
  if (filters.quietDays !== 0) labels.push(`Quiet for: ${QUIET_DAYS_LABELS[filters.quietDays]}`)
  return labels
}
