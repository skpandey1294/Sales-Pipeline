import type { Deal, DealId } from './deal'

type ById = Readonly<Record<DealId, Deal>>

export interface MergeResult {
  readonly byId: ById
  /** Deals that were actually newer than what we held. */
  readonly applied: readonly Deal[]
}

/**
 * Version-guarded merge. Anything not newer than what we hold is ignored, so
 * out-of-order or duplicate events can never move a deal backwards, and the
 * result does not depend on arrival order. One copy of `byId` per batch.
 */
export function mergeDeals(byId: ById, incoming: readonly Deal[]): MergeResult {
  let next: Record<DealId, Deal> | null = null
  const applied: Deal[] = []

  for (const deal of incoming) {
    const existing = (next ?? byId)[deal.id]
    if (existing !== undefined && existing.version >= deal.version) continue
    next ??= { ...byId }
    next[deal.id] = deal
    applied.push(deal)
  }
  return { byId: next ?? byId, applied }
}

/**
 * Undo optimistic edits – but only where nothing newer has landed since
 * (a teammate's update must not be clobbered by our rollback).
 */
export function restoreDeals(byId: ById, before: readonly Deal[]): ById {
  let next: Record<DealId, Deal> | null = null
  for (const old of before) {
    const current = (next ?? byId)[old.id]
    if (current !== undefined && current.version === old.version && current !== old) {
      next ??= { ...byId }
      next[old.id] = old
    }
  }
  return next ?? byId
}
