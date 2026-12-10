import { describe, expect, it } from 'vitest'
import { DEFAULT_FILTERS, toggleSort, type Deal, type DealId, type DealOwner, type OwnerId } from '@/domain'
import { mergeDeals, restoreDeals } from './merge'
import { priorityReasons, priorityScore, startOfDay, timingOf } from './priority'
import { buildView, funnelTotals, type Funnel } from './query'

const NOW = Date.parse('2026-12-06T10:00:00Z')
const TODAY = startOfDay(NOW)

// Plain strings are fine in tests; the cast stands in for the branded constructors.
function deal(over: Partial<Record<keyof Deal, unknown>> = {}): Deal {
  return {
    id: 'd1' as DealId,
    name: 'Acme',
    value: 100_000,
    stage: 'contacted',
    ownerId: 'o1' as OwnerId,
    expectedCloseDate: '2026-12-20',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-12-05T00:00:00Z',
    version: 1,
    ...over,
  } as Deal
}

const byId = (...deals: Deal[]) => Object.fromEntries(deals.map((d) => [d.id, d])) as Record<DealId, Deal>

describe('mergeDeals', () => {
  it('ignores stale and duplicate versions, in any arrival order', () => {
    const v1 = deal({ version: 1, stage: 'new_lead' })
    const v2 = deal({ version: 2, stage: 'demo_done' })
    const v3 = deal({ version: 3, stage: 'won' })

    const inOrder = mergeDeals(byId(v1), [v2, v3]).byId
    const shuffled = mergeDeals(byId(v1), [v3, v2, v2, v1]).byId

    expect(inOrder['d1' as DealId]).toBe(v3)
    expect(shuffled['d1' as DealId]).toBe(v3)
  })

  it('returns the same object when nothing is newer', () => {
    const state = byId(deal({ version: 5 }))
    const result = mergeDeals(state, [deal({ version: 4 })])
    expect(result.byId).toBe(state)
    expect(result.applied).toHaveLength(0)
  })
})

describe('restoreDeals (rollback)', () => {
  it('rolls back our optimistic edit', () => {
    const before = deal({ stage: 'contacted' })
    const optimistic = { ...before, stage: 'won' } as Deal
    expect(restoreDeals(byId(optimistic), [before])['d1' as DealId]).toBe(before)
  })

  it('does not clobber a newer teammate update', () => {
    const before = deal({ version: 1 })
    const teammate = deal({ version: 2, stage: 'lost' })
    expect(restoreDeals(byId(teammate), [before])['d1' as DealId]).toBe(teammate)
  })
})

describe('priority', () => {
  it('overdue open deals outrank deals closing later', () => {
    const overdue = deal({ expectedCloseDate: '2026-12-01' })
    const later = deal({ expectedCloseDate: '2027-02-01' })
    expect(priorityScore(overdue, timingOf(overdue, TODAY))).toBeGreaterThan(
      priorityScore(later, timingOf(later, TODAY)),
    )
  })

  it('closed deals never need work', () => {
    const won = deal({ stage: 'won', expectedCloseDate: '2026-12-01' })
    expect(priorityScore(won, timingOf(won, TODAY))).toBe(0)
    expect(priorityReasons(won, timingOf(won, TODAY))).toEqual([])
  })

  it('explains why a deal is on the list', () => {
    const d = deal({
      expectedCloseDate: '2026-12-01',
      updatedAt: '2026-10-01T00:00:00Z',
      value: 2_000_000,
    })
    const reasons = priorityReasons(d, timingOf(d, TODAY))
    expect(reasons[0]).toMatch(/^Overdue 5d$/)
    expect(reasons.some((r) => r.startsWith('Stale'))).toBe(true)
    expect(reasons).toContain('High value')
  })
})

describe('toggleSort (column header click)', () => {
  it('flips direction when the same field is clicked again', () => {
    expect(toggleSort({ field: 'value', direction: 'asc' }, 'value')).toEqual({
      field: 'value',
      direction: 'desc',
    })
    expect(toggleSort({ field: 'value', direction: 'desc' }, 'value')).toEqual({
      field: 'value',
      direction: 'asc',
    })
  })

  it('starts a newly clicked field ascending', () => {
    expect(toggleSort({ field: 'value', direction: 'desc' }, 'name')).toEqual({
      field: 'name',
      direction: 'asc',
    })
  })
})

describe('buildView sorting', () => {
  const owners: Record<OwnerId, DealOwner> = {
    ['o1' as OwnerId]: { id: 'o1' as OwnerId, name: 'Zara', email: 'z@test.com' },
    ['o2' as OwnerId]: { id: 'o2' as OwnerId, name: 'Amit', email: 'a@test.com' },
  }

  const byId = (...deals: Deal[]) => Object.fromEntries(deals.map((d) => [d.id, d])) as Record<DealId, Deal>
  // 'today' narrows to deals closing within 2 days; use 'all' so the fixture dates don't matter.
  const allDeals = { ...DEFAULT_FILTERS, view: 'all' as const }

  it('sorts by owner name, not owner id', () => {
    const d1 = deal({ id: 'd1' as DealId, ownerId: 'o1' as OwnerId })
    const d2 = deal({ id: 'd2' as DealId, ownerId: 'o2' as OwnerId })
    const { ids } = buildView(
      byId(d1, d2),
      owners,
      allDeals,
      { field: 'ownerId', direction: 'asc' },
      NOW,
    )
    // Amit (o2) sorts before Zara (o1) alphabetically, even though o1 < o2.
    expect(ids).toEqual(['d2', 'd1'])
  })

  it('reverses order when direction flips', () => {
    const d1 = deal({ id: 'd1' as DealId, value: 100 })
    const d2 = deal({ id: 'd2' as DealId, value: 200 })
    const asc = buildView(byId(d1, d2), owners, allDeals, { field: 'value', direction: 'asc' }, NOW)
    const desc = buildView(byId(d1, d2), owners, allDeals, { field: 'value', direction: 'desc' }, NOW)
    expect(asc.ids).toEqual(['d1', 'd2'])
    expect(desc.ids).toEqual(['d2', 'd1'])
  })

  it('onlyIds ("Show these F") lists exactly those deals, even ones the other filters would hide', () => {
    const d1 = deal({ id: 'd1' as DealId, stage: 'won' }) // 'won' fails isOpenStage, so 'today' would hide it
    const d2 = deal({ id: 'd2' as DealId, stage: 'contacted' })
    const today = { ...DEFAULT_FILTERS, view: 'today' as const }
    const onlyIds = new Set(['d1' as DealId])
    const { ids } = buildView(byId(d1, d2), owners, today, { field: 'name', direction: 'asc' }, NOW, onlyIds)
    expect(ids).toEqual(['d1'])
  })
})

describe('funnelTotals', () => {
  const emptyStage = { count: 0, value: 0 }
  const baseFunnel: Funnel = {
    new_lead: emptyStage,
    contacted: emptyStage,
    demo_done: emptyStage,
    proposal_sent: emptyStage,
    negotiation: emptyStage,
    won: emptyStage,
    lost: emptyStage,
  }

  it('sums counts and values across all stages', () => {
    const funnel: Funnel = {
      ...baseFunnel,
      new_lead: { count: 10, value: 500_000 },
      contacted: { count: 5, value: 250_000 },
      won: { count: 2, value: 100_000 },
    }
    expect(funnelTotals(funnel)).toEqual({ count: 17, value: 850_000 })
  })

  it('returns zero totals for an empty funnel', () => {
    expect(funnelTotals(baseFunnel)).toEqual({ count: 0, value: 0 })
  })
})

describe('quietDays filter ("Quiet for")', () => {
  const owners: Record<OwnerId, DealOwner> = {
    ['o1' as OwnerId]: { id: 'o1' as OwnerId, name: 'Zara', email: 'z@test.com' },
  }

  it('with 90, only deals stale for 90 days or more stay', () => {
    const under = deal({ id: 'd1' as DealId, updatedAt: '2026-09-08T00:00:00Z' }) // 89 days
    const exact = deal({ id: 'd2' as DealId, updatedAt: '2026-09-07T00:00:00Z' }) // 90 days
    const over = deal({ id: 'd3' as DealId, updatedAt: '2026-09-06T00:00:00Z' }) // 91 days
    const filters = { ...DEFAULT_FILTERS, view: 'all' as const, quietDays: 90 as const }
    const { ids } = buildView(byId(under, exact, over), owners, filters, { field: 'name', direction: 'asc' }, NOW)
    expect(ids).toEqual(['d2', 'd3'])
  })

  it('0 ("Any time") applies no filter', () => {
    const fresh = deal({ id: 'd1' as DealId, updatedAt: '2026-12-05T00:00:00Z' })
    const filters = { ...DEFAULT_FILTERS, view: 'all' as const, quietDays: 0 as const }
    const { ids } = buildView(byId(fresh), owners, filters, { field: 'name', direction: 'asc' }, NOW)
    expect(ids).toEqual(['d1'])
  })
})
