import { describe, expect, it } from 'vitest'
import { emptyStateKind } from './emptyState'
import { DEFAULT_FILTERS, type OwnerId } from './deal'

const ownerId = 'o1' as OwnerId

describe('emptyStateKind', () => {
  it('is filtered when only search is on', () => {
    expect(emptyStateKind({ ...DEFAULT_FILTERS, search: 'acme' }, null)).toEqual({
      kind: 'filtered',
      labels: ['Search "acme"'],
    })
  })

  it('is filtered when only owner is on', () => {
    expect(emptyStateKind({ ...DEFAULT_FILTERS, ownerId }, 'Jane Lee')).toEqual({
      kind: 'filtered',
      labels: ['Owner: Jane Lee'],
    })
  })

  it('is filtered, listing both, when quiet-for and stage are on together', () => {
    const filters = { ...DEFAULT_FILTERS, view: 'closing_soon' as const, quietDays: 30 as const, stage: 'demo_done' as const }
    expect(emptyStateKind(filters, null)).toEqual({
      kind: 'filtered',
      labels: ['Stage: Demo Done', 'Quiet for: 30+ days'],
    })
  })

  it('is "today" when nothing is on and the tab is Today', () => {
    expect(emptyStateKind(DEFAULT_FILTERS, null)).toEqual({ kind: 'today' })
  })

  it('is "view" when nothing is on and the tab is All deals', () => {
    expect(emptyStateKind({ ...DEFAULT_FILTERS, view: 'all' }, null)).toEqual({ kind: 'view' })
  })
})
