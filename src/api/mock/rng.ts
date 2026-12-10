/** Seedable PRNG helpers so generated data is reproducible between runs. */

export type Random = () => number

/** mulberry32 – tiny, fast, good enough statistical quality for mock data. */
export function createRandom(seed: number): Random {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function randomInt(random: Random, min: number, max: number): number {
  return min + Math.floor(random() * (max - min + 1))
}

export function pick<T>(random: Random, items: readonly T[]): T {
  return items[Math.floor(random() * items.length)] as T
}

export interface Weighted<T> {
  readonly value: T
  readonly weight: number
}

/** Pre-computes cumulative weights; returns a fast sampler. */
export function createWeightedPicker<T>(
  entries: readonly Weighted<T>[],
): (random: Random) => T {
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0)
  return (random) => {
    let roll = random() * total
    for (const entry of entries) {
      roll -= entry.weight
      if (roll < 0) return entry.value
    }
    return (entries[entries.length - 1] as Weighted<T>).value
  }
}

/** Standard normal via Box–Muller. */
export function gaussian(random: Random): number {
  const u = 1 - random()
  const v = random()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

/**
 * Log-normal sample: real deal sizes are heavily right-skewed (many small
 * deals, a few very large ones), which a uniform distribution cannot mimic.
 */
export function logNormal(random: Random, median: number, sigma: number): number {
  return median * Math.exp(gaussian(random) * sigma)
}

export function shuffle<T>(random: Random, items: readonly T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j] as T, copy[i] as T]
  }
  return copy
}
