import { ApiError } from '../apiClient'
import { simulationStore } from './simulationStore'

export type RequestKind = 'read' | 'write'

const abortError = () => new DOMException('The operation was aborted.', 'AbortError')

/**
 * Resolves after a realistic delay, or rejects on abort / simulated failure,
 * mirroring `fetch`. Reads use a fixed latency; saves take a random time in
 * [min, max] (brief: 0.3 to 1.5 s) and fail at `writeFailureRate` (~1 in 10).
 */
export function simulateNetwork({
  signal,
  records = 0,
  kind = 'read',
}: {
  signal?: AbortSignal
  records?: number
  kind?: RequestKind
} = {}): Promise<void> {
  const c = simulationStore.getConfig()
  const base =
    kind === 'write'
      ? c.writeLatencyMinMs + Math.random() * Math.max(0, c.writeLatencyMaxMs - c.writeLatencyMinMs)
      : c.readLatencyMs * (0.7 + Math.random() * 0.6)
  const delayMs = base + records * c.perRecordMs
  const failureRate = kind === 'write' ? c.writeFailureRate : c.readFailureRate

  simulationStore.bump({ requests: 1 })

  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError())

    const onAbort = () => {
      clearTimeout(timer)
      reject(abortError())
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      if (Math.random() < failureRate) {
        if (kind === 'read') simulationStore.bump({ readFailures: 1 })
        reject(
          new ApiError(503, {
            message: 'Service temporarily unavailable (simulated)',
            code: 'MOCK_UNAVAILABLE',
          }),
        )
      } else {
        resolve()
      }
    }, delayMs)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}
