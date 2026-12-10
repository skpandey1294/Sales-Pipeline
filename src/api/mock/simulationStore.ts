/**
 * Runtime-tunable knobs and live counters for the mock backend.
 *
 * Same `subscribe`/`getSnapshot` contract as `useSyncExternalStore`, so the
 * simulation panel can change behaviour while the app runs. Counter updates
 * are throttled: notifying a UI per event during a 1,000-edit burst would
 * distort the very performance being measured.
 */

export interface SimulationConfig {
  /** Latency of read requests (page loads), ms. */
  readonly readLatencyMs: number
  /** Saves take a random time in [min, max] ms (brief: 300 to 1500). */
  readonly writeLatencyMinMs: number
  readonly writeLatencyMaxMs: number
  /** Extra ms per record in a request (transfer cost). */
  readonly perRecordMs: number
  /** Probability (0-1) a read fails with 503. */
  readonly readFailureRate: number
  /** Probability (0-1) a save request fails with 503; nothing is applied. */
  readonly writeFailureRate: number
  /** Probability (0-1) a teammate edits a deal in your save while it is in flight (-> 409). */
  readonly conflictRate: number
  /** In bulk saves, probability (0-1) that any single deal is rejected. */
  readonly bulkItemFailureRate: number
  /** Background teammate edits per second across the whole pipeline. */
  readonly teammatesPerSecond: number
}

export interface SimulationStats {
  readonly requests: number
  readonly readFailures: number
  readonly saveRequests: number
  readonly saveSuccesses: number
  readonly saveFailures: number
  readonly conflicts: number
  readonly teammateEdits: number
  readonly clientBatches: number
  readonly clientDealsApplied: number
  readonly lastBatchSize: number
  readonly lastBatchMs: number
  readonly maxBatchMs: number
}

export interface SimulationSnapshot {
  readonly config: SimulationConfig
  readonly stats: SimulationStats
}

function num(value: unknown, fallback: number): number {
  const parsed = Number(value)
  return value !== undefined && value !== '' && Number.isFinite(parsed) ? parsed : fallback
}

/** Defaults follow the brief; override with e.g. `VITE_MOCK_WRITE_FAILURE_RATE=0.3`. */
function configFromEnv(): SimulationConfig {
  const env = import.meta.env
  return {
    readLatencyMs: num(env.VITE_MOCK_READ_LATENCY_MS, 150),
    writeLatencyMinMs: num(env.VITE_MOCK_WRITE_MIN_MS, 300),
    writeLatencyMaxMs: num(env.VITE_MOCK_WRITE_MAX_MS, 1500),
    perRecordMs: num(env.VITE_MOCK_PER_RECORD_MS, 0.04),
    readFailureRate: num(env.VITE_MOCK_READ_FAILURE_RATE, 0.02),
    writeFailureRate: num(env.VITE_MOCK_WRITE_FAILURE_RATE, 0.1),
    conflictRate: num(env.VITE_MOCK_CONFLICT_RATE, 0.05),
    bulkItemFailureRate: num(env.VITE_MOCK_BULK_ITEM_FAILURE_RATE, 0.01),
    teammatesPerSecond: num(env.VITE_MOCK_TEAMMATE_RATE, 3),
  }
}

const ZERO_STATS: SimulationStats = {
  requests: 0,
  readFailures: 0,
  saveRequests: 0,
  saveSuccesses: 0,
  saveFailures: 0,
  conflicts: 0,
  teammateEdits: 0,
  clientBatches: 0,
  clientDealsApplied: 0,
  lastBatchSize: 0,
  lastBatchMs: 0,
  maxBatchMs: 0,
}

type CounterKey =
  | 'requests'
  | 'readFailures'
  | 'saveRequests'
  | 'saveSuccesses'
  | 'saveFailures'
  | 'conflicts'
  | 'teammateEdits'

const NOTIFY_MS = 250

let config = configFromEnv()
let live: SimulationStats = ZERO_STATS
let snapshot: SimulationSnapshot = { config, stats: live }
let timer: ReturnType<typeof setTimeout> | null = null
const listeners = new Set<() => void>()

function publish(): void {
  snapshot = { config, stats: live }
  for (const listener of [...listeners]) listener()
}

function publishSoon(): void {
  if (timer !== null) return
  timer = setTimeout(() => {
    timer = null
    publish()
  }, NOTIFY_MS)
}

export const simulationStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  getSnapshot: (): SimulationSnapshot => snapshot,
  getConfig: (): SimulationConfig => config,

  updateConfig(patch: Partial<SimulationConfig>): void {
    config = { ...config, ...patch }
    publish()
  },

  bump(delta: Partial<Record<CounterKey, number>>): void {
    const next = { ...live }
    for (const key of Object.keys(delta) as CounterKey[]) next[key] += delta[key] ?? 0
    live = next
    publishSoon()
  },

  /** Called by the client after it applies a batch of teammates' changes. */
  recordClientBatch(size: number, durationMs: number): void {
    live = {
      ...live,
      clientBatches: live.clientBatches + 1,
      clientDealsApplied: live.clientDealsApplied + size,
      lastBatchSize: size,
      lastBatchMs: durationMs,
      maxBatchMs: Math.max(live.maxBatchMs, durationMs),
    }
    publishSoon()
  },

  resetStats(): void {
    live = ZERO_STATS
    publish()
  },
}
