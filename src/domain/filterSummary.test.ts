import { describe, expect, it } from 'vitest'
import { activeFilterLabels } from './filterSummary'
import { DEFAULT_FILTERS, type OwnerId } from './deal'

const ownerId = 'o1' as OwnerId

describe('activeFilterLabels', () => {
  it('lists nothing when every filter is at its default', () => {
    expect(activeFilterLabels(DEFAULT_FILTERS, null)).toEqual([])
  })

  it('names a search term', () => {
    const labels = activeFilterLabels({ ...DEFAULT_FILTERS, search: '  acme  ' }, null)
    expect(labels).toEqual(['Search "acme"'])
  })

  it('names the owner by name, falling back when unknown', () => {
    const withName = activeFilterLabels({ ...DEFAULT_FILTERS, ownerId }, 'Jane Lee')
    expect(withName).toEqual(['Owner: Jane Lee'])

    const withoutName = activeFilterLabels({ ...DEFAULT_FILTERS, ownerId }, null)
    expect(withoutName).toEqual(['Owner: Unknown'])
  })

  it('names the stage and the quiet-for threshold', () => {
    const labels = activeFilterLabels(
      { ...DEFAULT_FILTERS, stage: 'contacted', quietDays: 30 },
      null,
    )
    expect(labels).toEqual(['Stage: Contacted', 'Quiet for: 30+ days'])
  })

  it('combines every active filter, in a stable order', () => {
    const labels = activeFilterLabels(
      { ...DEFAULT_FILTERS, search: 'acme', ownerId, stage: 'contacted', quietDays: 90 },
      'Jane Lee',
    )
    expect(labels).toEqual(['Search "acme"', 'Owner: Jane Lee', 'Stage: Contacted', 'Quiet for: 90+ days'])
  })
})
