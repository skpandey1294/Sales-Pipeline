import { beforeEach, describe, expect, it } from 'vitest'
import { simulationStore } from '@/api'
import { mockFetchDealsPage } from '@/api/mock/mockDealsApi'
import type { Deal, DealId } from '@/domain'
import { useDealsStore } from './dealsStore'

const calm = {
  readLatencyMs: 0,
  writeLatencyMinMs: 0,
  writeLatencyMaxMs: 0,
  perRecordMs: 0,
  readFailureRate: 0,
  writeFailureRate: 0,
  conflictRate: 0,
  bulkItemFailureRate: 0,
  teammatesPerSecond: 0,
} as const

let sample: readonly Deal[]

beforeEach(async () => {
  simulationStore.updateConfig(calm)
  const page = await mockFetchDealsPage({ limit: 50 })
  sample = page.items.slice(0, 20)
  const s = useDealsStore.getState()
  s.loadStarted()
  s.pageReceived(sample, sample.length)
  s.loadFinished()
})

function bumped(deal: Deal): Deal {
  return { ...deal, stage: 'won', version: deal.version + 1 }
}

describe('pendingRemote', () => {
  it('receiveRemote buffers teammate edits without touching byId or viewIds', () => {
    const before = useDealsStore.getState()
    const viewIdsBefore = before.viewIds
    const byIdBefore = before.byId

    const items = sample.map((deal) => ({ deal: bumped(deal), actorName: 'Asha' }))
    useDealsStore.getState().receiveRemote(items)

    const after = useDealsStore.getState()
    expect(after.byId).toBe(byIdBefore)
    expect(after.viewIds).toBe(viewIdsBefore)
    expect(after.pendingCount).toBe(sample.length)
    expect(after.pendingRemote.size).toBe(sample.length)
  })

  it('a burst of edits is one state update, coalesced per deal', () => {
    let notifications = 0
    const unsubscribe = useDealsStore.subscribe(() => { notifications++ })

    const items = sample.flatMap((deal) => [
      { deal: bumped(deal), actorName: 'Asha' },
      { deal: { ...bumped(deal), version: deal.version + 2 }, actorName: 'Rahul' },
    ])
    useDealsStore.getState().receiveRemote(items)

    unsubscribe()
    expect(notifications).toBe(1)
    expect(useDealsStore.getState().pendingCount).toBe(sample.length)
    // The newer version per deal wins.
    const touched = useDealsStore.getState().pendingRemote.get(sample[0]!.id)
    expect(touched?.actorName).toBe('Rahul')
  })

  it('applyPendingRemote merges into byId, marks rows touched, and rebuilds once, then clears pending', () => {
    const items = sample.map((deal) => ({ deal: bumped(deal), actorName: 'Asha' }))
    useDealsStore.getState().receiveRemote(items)

    useDealsStore.getState().applyPendingRemote()

    const state = useDealsStore.getState()
    expect(state.pendingCount).toBe(0)
    expect(state.pendingRemote.size).toBe(0)
    for (const deal of sample) {
      expect(state.byId[deal.id]?.stage).toBe('won')
      expect(state.remoteTouched[deal.id]?.actorName).toBe('Asha')
    }
    // "won" is a closed stage, so these deals no longer match the default (Today) view.
    const ids = new Set(sample.map((d) => d.id as DealId))
    expect(state.viewIds.some((id) => ids.has(id))).toBe(false)
  })

  it("Not now (no apply) leaves byId, viewIds and pendingRemote exactly as they were", () => {
    const before = useDealsStore.getState()
    const items = sample.map((deal) => ({ deal: bumped(deal), actorName: 'Asha' }))
    useDealsStore.getState().receiveRemote(items)

    const after = useDealsStore.getState()
    expect(after.byId).toBe(before.byId)
    expect(after.viewIds).toBe(before.viewIds)
    expect(after.pendingRemote.size).toBe(sample.length)
  })
})
