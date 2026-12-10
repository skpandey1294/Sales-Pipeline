import { beforeEach, describe, expect, it } from 'vitest'
import { simulationStore } from '@/api'
import { mockFetchDealsPage } from '@/api/mock/mockDealsApi'
import type { Deal, DealId } from '@/domain'
import { useDealsStore } from './dealsStore'

/** Fast, deterministic fake backend: no latency, no teammates, no random failures. */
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

// The fake server keeps its state between tests, so every test takes fresh
// "New Lead" deals (current versions) that no earlier test touched.
beforeEach(async () => {
  simulationStore.updateConfig(calm)
  const page = await mockFetchDealsPage({ limit: 5_000 })
  sample = page.items.filter((d) => d.stage === 'new_lead').slice(0, 150)
  const s = useDealsStore.getState()
  s.loadStarted()
  s.pageReceived(sample, sample.length)
  s.loadFinished()
})

const ids = () => sample.map((d) => d.id)
const stageOf = (id: DealId) => useDealsStore.getState().byId[id]?.stage

describe('bulk move', () => {
  it('saves every deal and keeps a single "done" operation for undo', async () => {
    await useDealsStore.getState().moveDeals(ids(), 'contacted')
    const { ops, rowStatus } = useDealsStore.getState()
    expect(ids().every((id) => stageOf(id) === 'contacted')).toBe(true)
    expect(ops).toHaveLength(1)
    expect(ops[0]?.status).toBe('done')
    expect(ops[0]?.savedIds).toHaveLength(sample.length)
    expect(Object.keys(rowStatus)).toHaveLength(0)
  })

  it('a rejected request rolls everything back and can be retried', async () => {
    simulationStore.updateConfig({ writeFailureRate: 1 })
    await useDealsStore.getState().moveDeals(ids(), 'contacted')

    let state = useDealsStore.getState()
    expect(ids().every((id) => stageOf(id) === 'new_lead')).toBe(true)
    expect(state.ops[0]?.status).toBe('failed')
    expect(state.ops[0]?.failedIds).toHaveLength(sample.length)
    expect(state.rowStatus[ids()[0] as DealId]?.status).toBe('failed')

    simulationStore.updateConfig({ writeFailureRate: 0 })
    await state.retryOp(state.ops[0]!.id)

    state = useDealsStore.getState()
    expect(ids().every((id) => stageOf(id) === 'contacted')).toBe(true)
    expect(state.ops.every((op) => op.status === 'done')).toBe(true)
    expect(Object.keys(state.rowStatus)).toHaveLength(0)
  })

  it('partial failure: failed deals roll back, the rest stay saved', async () => {
    simulationStore.updateConfig({ bulkItemFailureRate: 0.3 })
    await useDealsStore.getState().moveDeals(ids(), 'negotiation')

    const { ops } = useDealsStore.getState()
    const op = ops[0]!
    expect(op.status).toBe('failed')
    expect(op.failedIds.length).toBeGreaterThan(0)
    expect(op.savedIds.length).toBeGreaterThan(0)
    expect(op.savedIds.length + op.failedIds.length).toBe(sample.length)
    for (const id of op.failedIds) expect(stageOf(id)).toBe('new_lead')
    for (const id of op.savedIds) expect(stageOf(id)).toBe('negotiation')
  })

  it('undo restores the previous stage of saved deals', async () => {
    await useDealsStore.getState().moveDeals(ids(), 'won')
    const op = useDealsStore.getState().ops[0]!
    await useDealsStore.getState().undoOp(op.id)
    expect(ids().every((id) => stageOf(id) === 'new_lead')).toBe(true)
  })

  it('discard all marks the op "discarded" but keeps row status until the strip is dismissed', async () => {
    simulationStore.updateConfig({ writeFailureRate: 1 })
    await useDealsStore.getState().moveDeals(ids(), 'contacted')

    expect(useDealsStore.getState().ops[0]?.status).toBe('failed')
    useDealsStore.getState().discardAllFailed()

    const discarded = useDealsStore.getState()
    expect(discarded.ops).toHaveLength(1)
    expect(discarded.ops[0]?.status).toBe('discarded')
    expect(Object.keys(discarded.rowStatus)).toHaveLength(sample.length)

    useDealsStore.getState().dismissOp(discarded.ops[0]!.id)
    const dismissed = useDealsStore.getState()
    expect(dismissed.ops).toHaveLength(0)
    expect(Object.keys(dismissed.rowStatus)).toHaveLength(0)
  })

  it('a deal changed by a teammate mid-save is adopted, not overwritten', async () => {
    simulationStore.updateConfig({ conflictRate: 1 })
    await useDealsStore.getState().moveDeals(ids().slice(0, 50), 'contacted')
    const { ops } = useDealsStore.getState()
    expect(ops[0]?.conflictIds.length).toBe(1)
    expect(useDealsStore.getState().rowStatus[ops[0]!.conflictIds[0] as DealId]?.status).toBe('conflict')
  })

  it('"Show these F" restricts the table to exactly the failed and conflicted ids', async () => {
    simulationStore.updateConfig({ bulkItemFailureRate: 0.3 })
    await useDealsStore.getState().moveDeals(ids(), 'negotiation')

    const op = useDealsStore.getState().ops[0]!
    const expected = [...op.failedIds, ...op.conflictIds]
    useDealsStore.getState().setOnlyIds(expected)

    const { viewIds } = useDealsStore.getState()
    expect(new Set(viewIds)).toEqual(new Set(expected))
  })

  it('dismiss clears the onlyIds filter and rebuilds the view', async () => {
    useDealsStore.getState().setFilters({ view: 'all' })
    simulationStore.updateConfig({ bulkItemFailureRate: 0.3 })
    await useDealsStore.getState().moveDeals(ids(), 'negotiation')

    const op = useDealsStore.getState().ops[0]!
    const failedIds = [...op.failedIds, ...op.conflictIds]
    useDealsStore.getState().setOnlyIds(failedIds)
    expect(useDealsStore.getState().viewIds).toHaveLength(failedIds.length)

    useDealsStore.getState().dismissOp(op.id)

    expect(useDealsStore.getState().onlyIds).toBeNull()
    expect(useDealsStore.getState().viewIds.length).toBeGreaterThan(failedIds.length)
  })

  it('discardOp clears the onlyIds filter and rebuilds the view', async () => {
    useDealsStore.getState().setFilters({ view: 'all' })
    simulationStore.updateConfig({ bulkItemFailureRate: 0.3 })
    await useDealsStore.getState().moveDeals(ids(), 'negotiation')

    const op = useDealsStore.getState().ops[0]!
    const failedIds = [...op.failedIds, ...op.conflictIds]
    useDealsStore.getState().setOnlyIds(failedIds)
    expect(useDealsStore.getState().viewIds).toHaveLength(failedIds.length)

    useDealsStore.getState().discardOp(op.id)

    expect(useDealsStore.getState().onlyIds).toBeNull()
    expect(useDealsStore.getState().viewIds.length).toBeGreaterThan(failedIds.length)
  })

  it('a move on a deal that is still saving is never dropped silently', async () => {
    simulationStore.updateConfig({ writeLatencyMinMs: 20, writeLatencyMaxMs: 20 })
    const first = useDealsStore.getState().moveDeals([ids()[0] as DealId], 'contacted')
    await useDealsStore.getState().moveDeals([ids()[0] as DealId], 'negotiation')

    expect(useDealsStore.getState().skipNotice?.message).toBe('Still saving, try again in a moment')
    await first
  })
})
