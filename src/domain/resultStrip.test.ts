import { describe, expect, it } from 'vitest'
import type { DealId } from './deal'
import type { Move, Operation } from './operation'
import { describeNotice, describeOperation } from './resultStrip'

function move(id: string, to: Operation['to']): Move {
  return { id: id as DealId, from: 'new_lead', to: to! }
}

function op(over: Partial<Operation>): Operation {
  return {
    id: 1,
    to: 'contacted',
    dealName: null,
    moves: [move('d1', 'contacted')],
    status: 'saving',
    settled: 0,
    savedIds: [],
    failedIds: [],
    conflictIds: [],
    error: null,
    ...over,
  }
}

describe('describeOperation', () => {
  it('one deal saved: names it, offers Undo, auto-hideable', () => {
    const view = describeOperation(
      op({ dealName: 'Acme Corp', status: 'done', savedIds: ['d1' as DealId] }),
    )
    expect(view.text).toBe('Moved Acme Corp to Contacted. Saved.')
    expect(view.tone).toBe('success')
    expect(view.undo).toBe('Undo')
    expect(view.dismiss).toBe(true)
    expect(view.retry).toBeNull()
  })

  it('cuts a long deal name with an ellipsis', () => {
    const longName = 'A'.repeat(40)
    const view = describeOperation(op({ dealName: longName, status: 'done', savedIds: ['d1' as DealId] }))
    expect(view.text).toContain('…')
    expect(view.text.length).toBeLessThan(longName.length + 30)
  })

  it('one deal not saved: stays until handled, no Dismiss', () => {
    const view = describeOperation(op({ dealName: 'Acme', status: 'failed', failedIds: ['d1' as DealId] }))
    expect(view.text).toBe('Could not move Acme to Contacted')
    expect(view.retry).toBe('Retry')
    expect(view.discard).toBe('Discard')
    expect(view.dismiss).toBe(false)
  })

  it('many deals saving: shows progress', () => {
    const moves = [move('d1', 'won'), move('d2', 'won'), move('d3', 'won')]
    const view = describeOperation(op({ to: 'won', moves, status: 'saving', settled: 1 }))
    expect(view.text).toBe('Moving 3 deals to Won: 1 of 3 saved')
    expect(view.progress).toEqual({ value: 1, max: 3 })
  })

  it('many deals finished with failures: offers Retry, Discard and Show these', () => {
    const moves = [move('d1', 'won'), move('d2', 'won'), move('d3', 'won')]
    const view = describeOperation(
      op({ to: 'won', moves, status: 'failed', savedIds: ['d1' as DealId], failedIds: ['d2' as DealId], conflictIds: ['d3' as DealId] }),
    )
    expect(view.text).toBe('Moved 3 deals to Won: 1 saved, 2 not saved')
    expect(view.retry).toBe('Retry 2')
    expect(view.discard).toBe('Discard 2')
    expect(view.showFailed).toBe('Show these 2')
    expect(view.dismiss).toBe(true)
  })

  it('many deals finished with no failures: offers Undo this move', () => {
    const moves = [move('d1', 'won'), move('d2', 'won')]
    const view = describeOperation(op({ to: 'won', moves, status: 'done', savedIds: ['d1' as DealId, 'd2' as DealId] }))
    expect(view.text).toBe('2 deals moved to Won')
    expect(view.undo).toBe('Undo this move')
  })

  it('after Discard: names what moved and what came back', () => {
    const moves = [move('d1', 'won'), move('d2', 'won'), move('d3', 'won')]
    const view = describeOperation(
      op({ to: 'won', moves, status: 'discarded', savedIds: ['d1' as DealId], failedIds: ['d2' as DealId], conflictIds: ['d3' as DealId] }),
    )
    expect(view.text).toBe('1 deals moved to Won. 2 could not be moved and went back to their old stage.')
    expect(view.showFailed).toBe('Show these 2')
    expect(view.retry).toBeNull()
    expect(view.dismiss).toBe(true)
  })

  it('an undo that sends deals back to different stages has no single stage to name', () => {
    const moves = [
      { id: 'd1' as DealId, from: 'contacted' as const, to: 'new_lead' as const },
      { id: 'd2' as DealId, from: 'demo_done' as const, to: 'contacted' as const },
    ]
    const view = describeOperation(op({ to: null, moves, status: 'done', savedIds: ['d1' as DealId, 'd2' as DealId] }))
    expect(view.text).toBe('2 deals moved')
  })
})

describe('describeNotice', () => {
  it('turns a skipped move into a dismissible, non-actionable line', () => {
    const view = describeNotice('Already in Won')
    expect(view.text).toBe('Already in Won')
    expect(view.tone).toBe('info')
    expect(view.dismiss).toBe(true)
    expect(view.undo).toBeNull()
  })
})
