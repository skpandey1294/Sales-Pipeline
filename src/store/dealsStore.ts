import { create } from 'zustand'
import { dealService } from '@/api'
import { BULK_CHUNK_SIZE, BULK_CONCURRENCY } from '@/constants/pipeline'
import {
  DEFAULT_FILTERS,
  DEFAULT_SORT,
  STAGE_LABELS,
  type BulkItemResult,
  type Deal,
  type DealFilters,
  type DealId,
  type DealOwner,
  type DealSort,
  type DealStage,
  type LoadStatus,
  type Move,
  type Operation,
  type OwnerId,
  type PendingItem,
  type RemoteTouch,
  type RowState,
} from '@/domain'
import { mergeDeals, restoreDeals } from '@/domain/merge'
import { buildView, type Funnel } from '@/domain/query'
import { announce } from '@/lib/announcer'
import { formatCount } from '@/utils/format'

/** A move that never ran (still saving, or already there) – shown once in the strip. */
export interface SkipNotice {
  readonly id: number
  readonly message: string
}

/* ---------------------------------- state ---------------------------------- */

export interface DealsState {
  readonly byId: Readonly<Record<DealId, Deal>>
  readonly owners: Readonly<Record<OwnerId, DealOwner>>
  readonly ownerIds: readonly OwnerId[]
  readonly status: LoadStatus
  readonly error: string | null
  readonly loadedCount: number
  readonly totalCount: number

  readonly filters: DealFilters
  readonly sort: DealSort

  /**
   * The list the user sees is a SNAPSHOT. It is rebuilt only when the user
   * changes filters/sort or presses Refresh, never on live updates, so rows
   * don't jump while someone is reading or clicking them.
   */
  readonly viewIds: readonly DealId[]
  readonly funnel: Funnel
  /** Timestamp the snapshot was taken (drives "overdue", "stale"). */
  readonly viewNow: number

  /** Deals a teammate's update was applied to, since the last snapshot -> who and when. */
  readonly remoteTouched: Readonly<Record<DealId, RemoteTouch>>

  /**
   * Teammate edits buffered since the last Apply. Nothing here touches
   * `byId` or `viewIds` - the screen holds still until the user applies them.
   */
  readonly pendingRemote: ReadonlyMap<DealId, PendingItem>
  readonly pendingCount: number

  readonly rowStatus: Readonly<Record<DealId, RowState>>
  readonly ops: readonly Operation[]
  readonly skipNotice: SkipNotice | null
  /** "Show these F": restricts the table to exactly these ids, set from the result strip. */
  readonly onlyIds: readonly DealId[] | null
}

interface DealsActions {
  loadStarted: () => void
  pageReceived: (deals: readonly Deal[], total: number) => void
  loadFinished: () => void
  loadFailed: (message: string) => void
  ownersReceived: (owners: readonly DealOwner[]) => void

  setFilters: (patch: Partial<DealFilters>) => void
  resetFilters: () => void
  setSort: (sort: DealSort) => void
  /** Re-run the query against current data ("Refresh"). */
  rebuildView: () => void

  /** Buffer teammate edits without touching `byId`/`viewIds` (called every flush). */
  receiveRemote: (items: readonly PendingItem[]) => void
  /** Merge every buffered teammate edit into `byId`, then rebuild the snapshot once. */
  applyPendingRemote: () => void

  moveDeals: (
    ids: readonly DealId[],
    to: DealStage,
    opts?: { rebuild?: boolean; reason?: string },
  ) => Promise<void>
  retryOp: (opId: number) => Promise<void>
  retryAllFailed: () => Promise<void>
  undoOp: (opId: number) => Promise<void>
  dismissOp: (opId: number) => void
  discardOp: (opId: number) => void
  discardAllFailed: () => void
  setOnlyIds: (ids: readonly DealId[] | null) => void
  clearSkipNotice: () => void
  /** Esc: dismiss a finished, auto-hiding strip (a success, or an informational notice). */
  dismissLatest: () => void
}

const emptyFunnel = (): Funnel =>
  Object.fromEntries(
    (Object.keys(STAGE_LABELS) as DealStage[]).map((s) => [s, { count: 0, value: 0 }]),
  ) as Funnel

const initialState: DealsState = {
  byId: {},
  owners: {},
  ownerIds: [],
  status: 'idle',
  error: null,
  loadedCount: 0,
  totalCount: 0,
  filters: DEFAULT_FILTERS,
  sort: DEFAULT_SORT,
  viewIds: [],
  funnel: emptyFunnel(),
  viewNow: Date.now(),
  remoteTouched: {},
  pendingRemote: new Map(),
  pendingCount: 0,
  rowStatus: {},
  ops: [],
  skipNotice: null,
  onlyIds: null,
}

let opSeq = 0

/** Why a requested move never ran, for the one deal that explains it best. */
function skipReason(
  byId: Readonly<Record<DealId, Deal>>,
  rowStatus: Readonly<Record<DealId, RowState>>,
  requested: readonly Move[],
): string | null {
  for (const m of requested) {
    if (rowStatus[m.id]?.status === 'saving') return 'Still saving, try again in a moment'
  }
  for (const m of requested) {
    if (byId[m.id]?.stage === m.to) return `Already in ${STAGE_LABELS[m.to]}`
  }
  return null
}

export const useDealsStore = create<DealsState & DealsActions>()((set, get) => {
  /** Rebuild the snapshot from the current state. */
  const rebuilt = (s: DealsState): Partial<DealsState> => {
    const now = Date.now()
    const onlyIds = s.onlyIds ? new Set(s.onlyIds) : undefined
    const { ids, funnel } = buildView(s.byId, s.owners, s.filters, s.sort, now, onlyIds)
    return { viewIds: ids, funnel, viewNow: now, remoteTouched: {} }
  }

  const patchOp = (opId: number, fn: (op: Operation) => Operation) =>
    (s: DealsState): Partial<DealsState> => ({
      ops: s.ops.map((op) => (op.id === opId ? fn(op) : op)),
    })

  /**
   * Core of saving. Optimistically applies the moves, then saves in chunks
   * (a few at a time) and reconciles per deal: saved / changed by a teammate /
   * failed (rolled back). Handles one deal and 20,000 deals identically.
   */
  async function runMoves(requested: readonly Move[], rebuild: boolean, reason?: string): Promise<void> {
    const s0 = get()
    // One save per deal at a time; skip no-ops, but never drop them silently.
    const moves = requested.filter((m) => {
      const deal = s0.byId[m.id]
      return deal !== undefined && deal.stage !== m.to && s0.rowStatus[m.id]?.status !== 'saving'
    })
    if (moves.length === 0) {
      const message = skipReason(s0.byId, s0.rowStatus, requested)
      if (message) set({ skipNotice: { id: ++opSeq, message } })
      return
    }

    const opId = ++opSeq
    const before = new Map<DealId, Deal>()
    for (const m of moves) before.set(m.id, s0.byId[m.id] as Deal)
    const to = moves.every((m) => m.to === moves[0]!.to) ? moves[0]!.to : null
    const dealName = moves.length === 1 ? (before.get(moves[0]!.id) as Deal).name : null

    // 1) Optimistic: show the result immediately (same version until the server answers).
    set((s) => {
      const byId = { ...s.byId }
      const rowStatus = { ...s.rowStatus }
      for (const m of moves) {
        byId[m.id] = { ...(before.get(m.id) as Deal), stage: m.to }
        rowStatus[m.id] = { status: 'saving', to: m.to }
      }
      const op: Operation = {
        id: opId, to, dealName, moves, status: 'saving', settled: 0,
        savedIds: [], failedIds: [], conflictIds: [], error: null,
      }
      return { byId, rowStatus, ops: [...s.ops, op] }
    })
    const noun = dealName ?? `${formatCount(moves.length)} deals`
    const toText = to !== null ? ` to ${STAGE_LABELS[to]}` : ''
    announce(`Moving ${noun}${toText}. Saving.`)

    // 2) Group by target stage (a bulk undo can mix stages), then chunk.
    const byTarget = new Map<DealStage, Move[]>()
    for (const m of moves) byTarget.set(m.to, [...(byTarget.get(m.to) ?? []), m])
    const chunks: { to: DealStage; moves: Move[] }[] = []
    for (const [chunkTo, list] of byTarget) {
      for (let i = 0; i < list.length; i += BULK_CHUNK_SIZE) {
        chunks.push({ to: chunkTo, moves: list.slice(i, i + BULK_CHUNK_SIZE) })
      }
    }

    // 3) Reconcile one chunk's answer.
    const settleChunk = (chunk: { to: DealStage; moves: Move[] }, results: readonly BulkItemResult[] | Error) => {
      const saved: Deal[] = []
      const adopted: Deal[] = []
      const rollbackIds: DealId[] = []
      const failedIds: DealId[] = []
      const conflictIds: DealId[] = []
      let error: string | null = null

      if (results instanceof Error) {
        // Whole request failed: nothing was applied on the server.
        error = results.message
        for (const m of chunk.moves) {
          failedIds.push(m.id)
          rollbackIds.push(m.id)
        }
      } else {
        for (const r of results) {
          if (r.status === 'ok') saved.push(r.deal)
          else if (r.status === 'conflict') {
            adopted.push(r.current)
            conflictIds.push(r.id)
          } else {
            error = r.message
            failedIds.push(r.id)
            rollbackIds.push(r.id)
          }
        }
      }

      set((s) => {
        let { byId } = mergeDeals(s.byId, [...saved, ...adopted])
        byId = restoreDeals(byId, rollbackIds.map((id) => before.get(id) as Deal))
        const rowStatus = { ...s.rowStatus }
        for (const d of saved) delete rowStatus[d.id]
        for (const id of failedIds) rowStatus[id] = { status: 'failed', to: chunk.to }
        for (const id of conflictIds) rowStatus[id] = { status: 'conflict', to: chunk.to }
        return {
          byId,
          rowStatus,
          ...patchOp(opId, (op) => ({
            ...op,
            settled: op.settled + chunk.moves.length,
            savedIds: [...op.savedIds, ...saved.map((d) => d.id)],
            failedIds: [...op.failedIds, ...failedIds],
            conflictIds: [...op.conflictIds, ...conflictIds],
            error: error ?? op.error,
          }))(s),
        }
      })
    }

    // 4) Run chunks with limited concurrency.
    let next = 0
    const worker = async () => {
      while (next < chunks.length) {
        const chunk = chunks[next++] as (typeof chunks)[number]
        try {
          const results = await dealService.bulkUpdate(
            chunk.moves.map((m) => ({
              id: m.id,
              expectedVersion: (before.get(m.id) as Deal).version,
            })),
            { stage: chunk.to },
            reason,
          )
          settleChunk(chunk, results)
        } catch (e) {
          settleChunk(chunk, e instanceof Error ? e : new Error('Save failed'))
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(BULK_CONCURRENCY, chunks.length) }, worker))

    // 5) Finish: only the latest successful op stays (for Undo); problems stay until handled.
    set((s) => {
      const finished = s.ops.find((op) => op.id === opId)
      const problems = finished !== undefined && (finished.failedIds.length > 0 || finished.conflictIds.length > 0)
      const ops = s.ops
        .map((op) => (op.id === opId ? { ...op, status: problems ? ('failed' as const) : ('done' as const) } : op))
        .filter((op) => op.id === opId || op.status !== 'done')
      return { ops }
    })

    const done = get().ops.find((op) => op.id === opId)
    if (done) {
      const parts = [`${formatCount(done.savedIds.length)} saved`]
      if (done.failedIds.length) parts.push(`${formatCount(done.failedIds.length)} not saved`)
      if (done.conflictIds.length) parts.push(`${formatCount(done.conflictIds.length)} changed by a teammate`)
      announce(parts.join(', '))
    }
    if (rebuild) get().rebuildView()
  }

  const movesFor = (op: Operation, ids: readonly DealId[]) => {
    const wanted = new Set(ids)
    return op.moves.filter((m) => wanted.has(m.id))
  }

  return {
    ...initialState,

    loadStarted: () => set({ ...initialState, status: 'loading', viewNow: Date.now() }),

    pageReceived: (deals, total) =>
      set((s) => {
        const { byId, applied } = mergeDeals(s.byId, deals)
        return { byId, loadedCount: s.loadedCount + applied.length, totalCount: total }
      }),

    loadFinished: () => set((s) => ({ status: 'success', ...rebuilt(s) })),
    loadFailed: (message) => set({ status: 'error', error: message }),

    ownersReceived: (owners) =>
      set({
        owners: Object.fromEntries(owners.map((o) => [o.id, o])) as Record<OwnerId, DealOwner>,
        ownerIds: owners.map((o) => o.id),
      }),

    setFilters: (patch) =>
      set((s) => {
        const next = { ...s, filters: { ...s.filters, ...patch } }
        return { filters: next.filters, ...rebuilt(next) }
      }),
    resetFilters: () =>
      set((s) => ({ filters: DEFAULT_FILTERS, ...rebuilt({ ...s, filters: DEFAULT_FILTERS }) })),
    setSort: (sort) => set((s) => ({ sort, ...rebuilt({ ...s, sort }) })),
    rebuildView: () => set((s) => rebuilt(s)),

    receiveRemote: (items) =>
      set((s) => {
        const next = new Map(s.pendingRemote)
        let changed = false
        for (const item of items) {
          const held = next.get(item.deal.id)
          if (held === undefined || item.deal.version > held.deal.version) {
            next.set(item.deal.id, item)
            changed = true
          }
        }
        if (!changed) return s
        return { pendingRemote: next, pendingCount: next.size }
      }),

    // Merges every pending deal into byId, then rebuilds the snapshot once -
    // both in the same `set`, so `rebuilt`'s own reset can't wipe the fresh
    // remoteTouched entries this same Apply just wrote.
    applyPendingRemote: () =>
      set((s) => {
        if (s.pendingRemote.size === 0) return s
        const items = [...s.pendingRemote.values()]
        const { byId, applied } = mergeDeals(s.byId, items.map((i) => i.deal))
        const actors = new Map(items.map((i) => [i.deal.id, i.actorName]))
        const remoteTouched: Record<DealId, RemoteTouch> = {}
        for (const deal of applied) {
          remoteTouched[deal.id] = { actorName: actors.get(deal.id) ?? 'A teammate', at: deal.updatedAt }
        }
        return {
          ...rebuilt({ ...s, byId }),
          byId,
          pendingRemote: new Map(),
          pendingCount: 0,
          remoteTouched,
        }
      }),

    moveDeals: (ids, to, opts) => {
      const { byId } = get()
      const moves = ids.flatMap((id) => {
        const deal = byId[id]
        return deal ? [{ id, from: deal.stage, to }] : []
      })
      return runMoves(moves, opts?.rebuild ?? false, opts?.reason)
    },

    retryOp: async (opId) => {
      const op = get().ops.find((o) => o.id === opId)
      if (!op) return
      const ids = [...op.failedIds, ...op.conflictIds]
      // Clear stale markers, drop the old entry, run again against fresh versions.
      set((s) => {
        const rowStatus = { ...s.rowStatus }
        for (const id of ids) delete rowStatus[id]
        return { rowStatus, ops: s.ops.filter((o) => o.id !== opId) }
      })
      await runMoves(movesFor(op, ids), false)
    },

    retryAllFailed: async () => {
      for (const op of get().ops.filter((o) => o.status === 'failed')) await get().retryOp(op.id)
    },

    undoOp: async (opId) => {
      const op = get().ops.find((o) => o.id === opId)
      if (!op) return
      set((s) => ({ ops: s.ops.filter((o) => o.id !== opId) }))
      const reverse = movesFor(op, op.savedIds).map((m) => ({ id: m.id, from: m.to, to: m.from }))
      await runMoves(reverse, true)
    },

    dismissOp: (opId) =>
      set((s) => {
        const op = s.ops.find((o) => o.id === opId)
        if (!op) return s
        const rowStatus = { ...s.rowStatus }
        for (const id of [...op.failedIds, ...op.conflictIds]) delete rowStatus[id]
        const ops = s.ops.filter((o) => o.id !== opId)
        // If the user had filtered to the failed rows via "Show these N", clear
        // that filter and rebuild the snapshot so the full list reappears.
        if (s.onlyIds !== null) {
          const next = { ...s, rowStatus, ops, onlyIds: null }
          return { ...next, ...rebuilt(next) }
        }
        return { rowStatus, ops, onlyIds: null }
      }),

    discardOp: (opId) => {
      const op = get().ops.find((o) => o.id === opId)
      if (!op) return
      // A single failed deal has nothing partial to report afterwards: discarding it is dismissing it.
      if (op.moves.length === 1) {
        get().dismissOp(opId)
        return
      }
      set((s) => {
        const ops = s.ops.map((o) => (o.id === opId ? { ...o, status: 'discarded' as const } : o))
        // Clear a "Show these N" filter so the full list reappears after Discard.
        if (s.onlyIds !== null) {
          const next = { ...s, ops, onlyIds: null }
          return { ...next, ...rebuilt(next) }
        }
        return { ops }
      })
    },

    discardAllFailed: () => {
      for (const op of get().ops.filter((o) => o.status === 'failed')) get().discardOp(op.id)
    },

    setOnlyIds: (onlyIds) => set((s) => ({ onlyIds, ...rebuilt({ ...s, onlyIds }) })),
    clearSkipNotice: () => set({ skipNotice: null }),

    dismissLatest: () => {
      const { ops, skipNotice } = get()
      const op = ops[ops.length - 1]
      if (skipNotice && (!op || skipNotice.id > op.id)) {
        set({ skipNotice: null })
        return
      }
      if (op && op.status === 'done') get().dismissOp(op.id)
    },
  }
})
