import type { DealChangeEvent, DealChangeListener } from '@/domain'

/**
 * Stand-in for a WebSocket / SSE stream. Each emitted frame is delivered after
 * its own random delay, so frames can arrive OUT OF ORDER – the client must
 * (and does) cope using deal versions.
 */
const listeners = new Set<DealChangeListener>()

const MIN_DELIVERY_MS = 20
const DELIVERY_JITTER_MS = 120

export function addChangeListener(listener: DealChangeListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function changeListenerCount(): number {
  return listeners.size
}

export function emitChanges(events: readonly DealChangeEvent[]): void {
  if (events.length === 0 || listeners.size === 0) return
  setTimeout(
    () => {
      for (const listener of [...listeners]) listener(events)
    },
    MIN_DELIVERY_MS + Math.random() * DELIVERY_JITTER_MS,
  )
}
