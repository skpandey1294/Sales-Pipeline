import {
  DEAL_STAGES,
  type Deal,
  type DealChangeEvent,
  type DealId,
  type ISODate,
  type UpdateDealInput,
} from '@/domain'
import { emitChanges } from './changeFeed'
import { commitChange, getDatabase, type MockDatabase } from './database'
import { simulationStore } from './simulationStore'

/**
 * Simulates teammates editing deals at the same time as the user.
 * Changes go through `commitChange`, so versions bump exactly as on a real
 * server and the user's in-flight saves can genuinely conflict.
 */

const TICK_MS = 100
const BURST_CHUNK = 100
const BURST_CHUNK_INTERVAL_MS = 50
/** Chance an edit targets a deal the user just touched (to provoke conflicts). */
const HOT_DEAL_BIAS = 0.2
const DAY_MS = 86_400_000

function randomChange(deal: Deal): UpdateDealInput {
  const roll = Math.random()

  if (roll < 0.55) {
    // Stage move – mostly forward through the funnel, sometimes backwards.
    const index = DEAL_STAGES.indexOf(deal.stage)
    const forward = Math.random() < 0.7
    const target = DEAL_STAGES[forward ? Math.min(index + 1, DEAL_STAGES.length - 1) : Math.max(index - 1, 0)]
    if (target !== undefined && target !== deal.stage) return { stage: target }
  }

  if (roll < 0.85) {
    const factor = 0.85 + Math.random() * 0.35
    return { value: Math.max(50_000, Math.round((deal.value * factor) / 1_000) * 1_000) }
  }

  const shiftDays = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 21))
  const shifted = new Date(`${deal.expectedCloseDate}T00:00:00Z`).getTime() + shiftDays * DAY_MS
  return { expectedCloseDate: new Date(shifted).toISOString().slice(0, 10) as ISODate }
}

function pickIndex(db: MockDatabase): number {
  if (db.recentlyEdited.length > 0 && Math.random() < HOT_DEAL_BIAS) {
    const id = db.recentlyEdited[Math.floor(Math.random() * db.recentlyEdited.length)] as DealId
    const index = db.indexById.get(id)
    if (index !== undefined) return index
  }
  return Math.floor(Math.random() * db.deals.length)
}

function editDeal(db: MockDatabase, index: number): DealChangeEvent | null {
  const deal = db.deals[index]
  if (deal === undefined) return null
  const actor = db.owners[Math.floor(Math.random() * db.owners.length)]
  const actorName = actor?.name ?? 'A teammate'
  const updated = commitChange(db, index, randomChange(deal), actorName)
  return { type: 'deal.updated', deal: updated, actorName }
}

function editMany(count: number): void {
  const db = getDatabase()
  const events: DealChangeEvent[] = []
  for (let i = 0; i < count; i++) {
    const event = editDeal(db, pickIndex(db))
    if (event !== null) events.push(event)
  }
  if (events.length > 0) {
    simulationStore.bump({ teammateEdits: events.length })
    emitChanges(events)
  }
}

let timer: ReturnType<typeof setInterval> | null = null
let carry = 0

/** Begin steady background editing at `teammatesPerSecond`. Idempotent. */
export function startTeammates(): void {
  if (timer !== null) return
  timer = setInterval(() => {
    // Read the rate every tick so the dev panel can change it live.
    carry += simulationStore.getConfig().teammatesPerSecond * (TICK_MS / 1000)
    const count = Math.floor(carry)
    carry -= count
    if (count > 0) editMany(count)
  }, TICK_MS)
}

export function stopTeammates(): void {
  if (timer !== null) clearInterval(timer)
  timer = null
  carry = 0
}

/** A teammate edits this specific deal right now (used to force a conflict). */
export function teammateEditDeal(id: DealId): DealChangeEvent | null {
  const db = getDatabase()
  const index = db.indexById.get(id)
  if (index === undefined) return null
  const event = editDeal(db, index)
  if (event !== null) {
    simulationStore.bump({ teammateEdits: 1 })
    emitChanges([event])
  }
  return event
}

/** Stress test: `count` edits spread over a few seconds in 100-edit frames. */
export function teammateBurst(count: number): void {
  let remaining = count
  const next = () => {
    const chunk = Math.min(BURST_CHUNK, remaining)
    if (chunk <= 0) return
    editMany(chunk)
    remaining -= chunk
    if (remaining > 0) setTimeout(next, BURST_CHUNK_INTERVAL_MS)
  }
  next()
}
