import {
  DEAL_STAGES,
  isOpenStage,
  type Deal,
  type DealFilters,
  type DealId,
  type DealOwner,
  type DealSort,
  type DealStage,
  type OwnerId,
  type SavedView,
  type StageSummary,
} from './deal'
import { priorityScore, startOfDay, timingOf, type DealTiming } from './priority'

function matchesView(view: SavedView, deal: Deal, timing: DealTiming): boolean {
  if (view === 'all') return true
  if (!isOpenStage(deal.stage)) return false
  if (view === 'today') return timing.daysToClose <= 2
  if (view === 'closing_soon') return timing.daysToClose >= 0 && timing.daysToClose <= 14
  return timing.staleDays >= 14
}

/**
 * Predicate for everything EXCEPT the stage chip. Funnel counts use this so
 * each chip shows how many deals it would reveal under the other filters.
 */
function createBaseMatcher(filters: DealFilters, today: number) {
  const search = filters.search.trim().toLowerCase()
  return (deal: Deal): boolean => {
    if (filters.ownerId !== null && deal.ownerId !== filters.ownerId) return false
    if (search !== '' && !deal.name.toLowerCase().includes(search)) return false
    if (filters.quietDays === 0 && filters.view === 'all') return true
    const timing = timingOf(deal, today)
    if (filters.quietDays > 0 && timing.staleDays < filters.quietDays) return false
    return filters.view === 'all' || matchesView(filters.view, deal, timing)
  }
}

/** Full predicate – used to dim ("ghost") rows that no longer match. */
export function createMatcher(filters: DealFilters, viewNow: number) {
  const today = startOfDay(viewNow)
  const base = createBaseMatcher(filters, today)
  return (deal: Deal): boolean =>
    (filters.stage === null || deal.stage === filters.stage) && base(deal)
}

export type Funnel = Readonly<Record<DealStage, StageSummary>>

export interface ViewResult {
  readonly ids: readonly DealId[]
  readonly funnel: Funnel
}

/**
 * One pass over all deals: filter, build funnel counts, score, sort.
 * Run on demand (filter/sort change, Refresh) – NOT on every live update –
 * which is what keeps the list from jumping under the user.
 */
export function buildView(
  byId: Readonly<Record<DealId, Deal>>,
  owners: Readonly<Record<OwnerId, DealOwner>>,
  filters: DealFilters,
  sort: DealSort,
  now: number,
  /** When set, the table shows exactly these deals ("Show these F"), bypassing the other filters. */
  onlyIds?: ReadonlySet<DealId>,
): ViewResult {
  const today = startOfDay(now)
  const base = createBaseMatcher(filters, today)

  const counts = Object.fromEntries(
    DEAL_STAGES.map((s) => [s, { count: 0, value: 0 }]),
  ) as Record<DealStage, { count: number; value: number }>

  const rows: { deal: Deal; score: number }[] = []
  const needScore = sort.field === 'priority'

  for (const id in byId) {
    const deal = byId[id as DealId] as Deal
    const matches = base(deal)
    if (matches) {
      const bucket = counts[deal.stage]
      bucket.count++
      bucket.value += deal.value
    }
    if (onlyIds !== undefined) {
      if (!onlyIds.has(deal.id)) continue
    } else {
      if (!matches) continue
      if (filters.stage !== null && deal.stage !== filters.stage) continue
    }
    rows.push({ deal, score: needScore ? priorityScore(deal, timingOf(deal, today)) : 0 })
  }

  const dir = sort.direction === 'asc' ? 1 : -1
  const { field } = sort
  rows.sort((a, b) => {
    switch (field) {
      case 'priority':
        return (
          (a.score - b.score) * dir ||
          (a.deal.expectedCloseDate < b.deal.expectedCloseDate ? -1 : a.deal.expectedCloseDate > b.deal.expectedCloseDate ? 1 : 0) * -dir ||
          (a.deal.value - b.deal.value) * dir
        )
      case 'value':
        return (a.deal.value - b.deal.value) * dir
      case 'name':
        return a.deal.name.localeCompare(b.deal.name) * dir
      case 'ownerId': {
        const l = owners[a.deal.ownerId]?.name ?? ''
        const r = owners[b.deal.ownerId]?.name ?? ''
        return l.localeCompare(r) * dir
      }
      case 'expectedCloseDate':
      case 'updatedAt': {
        const l = a.deal[field]
        const r = b.deal[field]
        return l === r ? 0 : l < r ? -dir : dir
      }
    }
  })

  return { ids: rows.map((r) => r.deal.id), funnel: counts }
}

/** Sum all stage counts and values — used by the "All stages" funnel chip. */
export function funnelTotals(funnel: Funnel): StageSummary {
  let count = 0
  let value = 0
  for (const stage of DEAL_STAGES) {
    count += funnel[stage].count
    value += funnel[stage].value
  }
  return { count, value }
}
