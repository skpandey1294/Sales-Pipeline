import { describe, expect, it } from 'vitest'
import type { DealHistoryEntry, DealId } from '@/domain'
import { describeHistory } from './historyTimeline'

function entry(over: Partial<Record<keyof DealHistoryEntry, unknown>> = {}): DealHistoryEntry {
  return {
    dealId: 'd1' as DealId,
    actorName: 'Asha',
    at: '2026-12-01T10:00:00Z',
    from: 'new_lead',
    to: 'contacted',
    ...over,
  } as DealHistoryEntry
}

describe('describeHistory', () => {
  it('turns a stage change into "From → To" text, keeping who and when', () => {
    const [row] = describeHistory([entry()])
    expect(row?.actorName).toBe('Asha')
    expect(row?.at).toBe('2026-12-01T10:00:00Z')
    expect(row?.text).toBe('New Lead → Contacted')
    expect(row?.reason).toBeNull()
  })

  it('carries the reason through when one was given', () => {
    const [row] = describeHistory([entry({ reason: 'Budget approved' })])
    expect(row?.reason).toBe('Budget approved')
  })

  it('keeps the given order (newest first, as fetchHistory returns it) and gives each row a unique key', () => {
    const rows = describeHistory([
      entry({ at: '2026-12-02T10:00:00Z', from: 'contacted', to: 'demo_done' }),
      entry({ at: '2026-12-01T10:00:00Z', from: 'new_lead', to: 'contacted' }),
    ])
    expect(rows.map((r) => r.text)).toEqual(['Contacted → Demo Done', 'New Lead → Contacted'])
    expect(new Set(rows.map((r) => r.key)).size).toBe(2)
  })

  it('returns an empty list for a deal with no history', () => {
    expect(describeHistory([])).toEqual([])
  })
})
