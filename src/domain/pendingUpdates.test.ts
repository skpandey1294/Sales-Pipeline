import { describe, expect, it } from 'vitest'
import { DEFAULT_FILTERS } from './deal'
import type { Deal, DealId, OwnerId } from './deal'
import { countLeavingView, describePendingUpdates, type PendingItem } from './pendingUpdates'

function deal(id: string, patch: Partial<Record<keyof Deal, unknown>> = {}): Deal {
  return {
    id: id as DealId,
    name: `Deal ${id}`,
    value: 100_000,
    stage: 'new_lead',
    ownerId: 'o1' as OwnerId,
    expectedCloseDate: '2026-01-01',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    version: 1,
    ...patch,
  } as Deal
}

const byId = (...deals: Deal[]) => Object.fromEntries(deals.map((d) => [d.id, d])) as Record<DealId, Deal>

const pendingOf = (...items: readonly PendingItem[]) =>
  new Map(items.map((i) => [i.deal.id, i])) as ReadonlyMap<DealId, PendingItem>

describe('describePendingUpdates', () => {
  it('reports which field(s) changed against the deal we currently hold', () => {
    const before = byId(deal('d1', { stage: 'new_lead', value: 100_000 }))
    const pending = pendingOf({
      deal: deal('d1', { stage: 'contacted', value: 100_000, version: 2 }),
      actorName: 'Asha',
    })

    const [row] = describePendingUpdates(before, pending)
    expect(row?.actorName).toBe('Asha')
    expect(row?.dealName).toBe('Deal d1')
    expect(row?.changes).toEqual([{ field: 'stage', label: 'Contacted' }])
  })

  it('reports every field that differs, not just the first', () => {
    const before = byId(deal('d1', { value: 100_000, expectedCloseDate: '2026-01-01' }))
    const pending = pendingOf({
      deal: deal('d1', { value: 200_000, expectedCloseDate: '2026-02-01', version: 2 }),
      actorName: 'Rahul',
    })

    const [row] = describePendingUpdates(before, pending)
    expect(row?.changes).toEqual([
      { field: 'value', to: 200_000 },
      { field: 'expectedCloseDate', to: '2026-02-01' },
    ])
  })

  it('treats a deal missing from byId as every field changed', () => {
    const pending = pendingOf({ deal: deal('d1'), actorName: 'Asha' })
    const [row] = describePendingUpdates({}, pending)
    expect(row?.changes.map((c) => c.field)).toEqual(['stage', 'value', 'expectedCloseDate'])
  })
})

describe('countLeavingView', () => {
  it('counts a visible deal that no longer matches the current filters once applied', () => {
    const pending = pendingOf({ deal: deal('d1', { stage: 'won', version: 2 }), actorName: 'Asha' })
    const filters = { ...DEFAULT_FILTERS, view: 'all' as const, stage: 'new_lead' as const }

    const count = countLeavingView(pending, ['d1'] as DealId[], filters, Date.now())
    expect(count).toBe(1)
  })

  it('ignores a pending change for a deal that is not currently visible', () => {
    const pending = pendingOf({ deal: deal('d1', { stage: 'won', version: 2 }), actorName: 'Asha' })
    const filters = { ...DEFAULT_FILTERS, view: 'all' as const, stage: 'new_lead' as const }

    const count = countLeavingView(pending, [], filters, Date.now())
    expect(count).toBe(0)
  })

  it('does not count a visible deal that still matches after the update', () => {
    const pending = pendingOf({ deal: deal('d1', { value: 150_000, version: 2 }), actorName: 'Asha' })
    const filters = { ...DEFAULT_FILTERS, view: 'all' as const }

    const count = countLeavingView(pending, ['d1'] as DealId[], filters, Date.now())
    expect(count).toBe(0)
  })
})
