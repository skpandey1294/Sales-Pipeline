import { describe, expect, it } from 'vitest'
import type { Deal, DealId, OwnerId } from './deal'
import { describeMoveConfirm } from './moveBreakdown'

function deal(id: string, stage: Deal['stage']): Deal {
  return {
    id: id as DealId,
    name: id,
    value: 0,
    stage,
    ownerId: 'o1' as OwnerId,
    expectedCloseDate: '2026-01-01',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    version: 1,
  } as Deal
}

const byId = (...deals: Deal[]) => Object.fromEntries(deals.map((d) => [d.id, d])) as Record<DealId, Deal>

describe('describeMoveConfirm', () => {
  it('counts by current stage, in funnel order, excluding the target stage', () => {
    const deals = byId(
      deal('d1', 'new_lead'),
      deal('d2', 'new_lead'),
      deal('d3', 'demo_done'),
      deal('d4', 'negotiation'),
    )
    const view = describeMoveConfirm(['d1', 'd2', 'd3', 'd4'] as DealId[], deals, 'contacted')

    expect(view.title).toBe('Move 4 deals to Contacted?')
    expect(view.confirmLabel).toBe('Move 4 deals')
    expect(view.total).toBe(4)
    expect(view.rows).toEqual([
      { stage: 'new_lead', text: '2 from New Lead' },
      { stage: 'demo_done', text: '1 from Demo Done' },
      { stage: 'negotiation', text: '1 from Negotiation' },
    ])
    expect(view.skippedText).toBeNull()
  })

  it('splits out deals already in the target stage and leaves them out of the total', () => {
    const deals = byId(deal('d1', 'contacted'), deal('d2', 'new_lead'))
    const view = describeMoveConfirm(['d1', 'd2'] as DealId[], deals, 'contacted')

    expect(view.total).toBe(1)
    expect(view.title).toBe('Move 1 deals to Contacted?')
    expect(view.rows).toEqual([{ stage: 'new_lead', text: '1 from New Lead' }])
    expect(view.skippedText).toBe('Already in Contacted, skipped (1)')
  })

  it('handles an id missing from byId without crashing', () => {
    const deals = byId(deal('d1', 'new_lead'))
    const view = describeMoveConfirm(['d1', 'missing'] as DealId[], deals, 'won')

    expect(view.total).toBe(1)
    expect(view.rows).toEqual([{ stage: 'new_lead', text: '1 from New Lead' }])
  })

  it('all selected deals already in the target stage: nothing to move', () => {
    const deals = byId(deal('d1', 'won'), deal('d2', 'won'))
    const view = describeMoveConfirm(['d1', 'd2'] as DealId[], deals, 'won')

    expect(view.total).toBe(0)
    expect(view.rows).toEqual([])
    expect(view.skippedText).toBe('Already in Won, skipped (2)')
  })
})
