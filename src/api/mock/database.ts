import { EXPECTED_DEAL_COUNT } from '@/constants/pipeline'
import type {
  Deal,
  DealHistoryEntry,
  DealId,
  DealOwner,
  ISODateTime,
  UpdateDealInput,
} from '@/domain'
import { generateDeals, generateOwners } from './generateDeals'
import { createRandom } from './rng'

/**
 * The mock "server's" source of truth. Seeds 50,000 deals lazily on first
 * access (not at import time, so app startup is never blocked).
 */
export interface MockDatabase {
  readonly owners: readonly DealOwner[]
  readonly deals: Deal[]
  readonly indexById: Map<DealId, number>
  /** Who last changed each deal – reported in 409 responses. */
  readonly lastModifiedBy: Map<DealId, string>
  /** Deals the user recently saved; teammates preferentially collide with these. */
  readonly recentlyEdited: DealId[]
  /** Stage-change history per deal, oldest first (fetchHistory reverses it). */
  readonly history: Map<DealId, DealHistoryEntry[]>
}

const RECENT_LIMIT = 25

let database: MockDatabase | null = null

export function getDatabase(): MockDatabase {
  if (database === null) {
    // Start of today (UTC) keeps output stable for the whole day.
    const today = Math.floor(Date.now() / 86_400_000) * 86_400_000
    const owners = generateOwners(40, createRandom(7))
    const deals = generateDeals(EXPECTED_DEAL_COUNT, owners, createRandom(50_000), today)
    database = {
      owners,
      deals,
      indexById: new Map(deals.map((deal, index) => [deal.id, index])),
      lastModifiedBy: new Map(),
      recentlyEdited: [],
      history: new Map(),
    }
  }
  return database
}

/**
 * Applies a change the way a real server would: bump `version`, stamp
 * `updatedAt`, remember who did it.
 */
export function commitChange(
  db: MockDatabase,
  index: number,
  patch: UpdateDealInput,
  actorName: string,
  reason?: string,
): Deal {
  const existing = db.deals[index]
  if (existing === undefined) throw new Error(`No deal at index ${index}`)

  const updated: Deal = {
    ...existing,
    ...patch,
    version: existing.version + 1,
    updatedAt: new Date().toISOString() as ISODateTime,
  }
  db.deals[index] = updated
  db.lastModifiedBy.set(updated.id, actorName)

  if (patch.stage !== undefined && patch.stage !== existing.stage) {
    const entry: DealHistoryEntry = {
      dealId: updated.id,
      actorName,
      at: updated.updatedAt,
      from: existing.stage,
      to: patch.stage,
      reason,
    }
    const list = db.history.get(updated.id) ?? []
    list.push(entry)
    db.history.set(updated.id, list)
  }

  return updated
}

export function rememberUserEdit(db: MockDatabase, id: DealId): void {
  db.recentlyEdited.push(id)
  if (db.recentlyEdited.length > RECENT_LIMIT) db.recentlyEdited.shift()
}

/** This deal's recorded stage changes, newest first. */
export function historyFor(db: MockDatabase, id: DealId): readonly DealHistoryEntry[] {
  return [...(db.history.get(id) ?? [])].reverse()
}
