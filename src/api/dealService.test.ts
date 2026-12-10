import { beforeEach, describe, expect, it } from 'vitest'
import type { Deal } from '@/domain'
import { dealService } from './dealService'
import { mockFetchDealsPage } from './mock/mockDealsApi'
import { simulationStore } from './mock/simulationStore'

/** Fast, deterministic fake backend: no latency, no random failures. */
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

let deal: Deal

// The fake server keeps its state between tests, so every test takes a fresh
// "New Lead" deal (current version) that no earlier test touched.
beforeEach(async () => {
  simulationStore.updateConfig(calm)
  const page = await mockFetchDealsPage({ limit: 5_000 })
  const found = page.items.find((d) => d.stage === 'new_lead')
  if (found === undefined) throw new Error('no new_lead deal in sample')
  deal = found
})

describe('deal history', () => {
  it('a successful move appends one entry with the reason', async () => {
    const [result] = await dealService.bulkUpdate(
      [{ id: deal.id, expectedVersion: deal.version }],
      { stage: 'contacted' },
      'Customer confirmed budget',
    )
    expect(result?.status).toBe('ok')

    const history = await dealService.fetchHistory(deal.id)
    expect(history).toHaveLength(1)
    expect(history[0]).toMatchObject({
      from: 'new_lead',
      to: 'contacted',
      reason: 'Customer confirmed budget',
    })
  })

  it('a failed move appends no history entry', async () => {
    simulationStore.updateConfig({ writeFailureRate: 1 })
    await expect(
      dealService.bulkUpdate([{ id: deal.id, expectedVersion: deal.version }], { stage: 'contacted' }),
    ).rejects.toThrow()

    const history = await dealService.fetchHistory(deal.id)
    expect(history).toHaveLength(0)
  })

  it('fetchHistory returns newest first', async () => {
    const [first] = await dealService.bulkUpdate(
      [{ id: deal.id, expectedVersion: deal.version }],
      { stage: 'contacted' },
    )
    if (first?.status !== 'ok') throw new Error('expected first move to save')

    await dealService.bulkUpdate([{ id: first.deal.id, expectedVersion: first.deal.version }], {
      stage: 'demo_done',
    })

    const history = await dealService.fetchHistory(deal.id)
    expect(history).toHaveLength(2)
    expect(history[0]).toMatchObject({ from: 'contacted', to: 'demo_done' })
    expect(history[1]).toMatchObject({ from: 'new_lead', to: 'contacted' })
  })
})
