import { isOpenStage, type Deal } from './deal'

const DAY_MS = 86_400_000
export const HIGH_VALUE_INR = 1_000_000 // ₹10 lakh
export const STALE_AFTER_DAYS = 14

export function startOfDay(now: number): number {
  return Math.floor(now / DAY_MS) * DAY_MS
}

/** Time facts about one deal, relative to `today` (start-of-day epoch ms). */
export interface DealTiming {
  /** Negative when the expected close date has passed. */
  readonly daysToClose: number
  readonly staleDays: number
}

export function timingOf(deal: Deal, today: number): DealTiming {
  const close = Date.parse(`${deal.expectedCloseDate}T00:00:00Z`)
  const touched = Date.parse(deal.updatedAt)
  return {
    daysToClose: Math.round((close - today) / DAY_MS),
    staleDays: Math.max(0, Math.floor((today - touched) / DAY_MS)),
  }
}

/** Higher = work on it sooner. Closed deals never need work. */
export function priorityScore(deal: Deal, timing: DealTiming): number {
  if (!isOpenStage(deal.stage)) return 0
  let score = 0
  if (timing.daysToClose < 0) score += 60 + Math.min(30, -timing.daysToClose)
  else if (timing.daysToClose <= 2) score += 50
  else if (timing.daysToClose <= 14) score += 25 - timing.daysToClose
  if (timing.staleDays >= STALE_AFTER_DAYS) score += 10 + Math.min(10, timing.staleDays - STALE_AFTER_DAYS)
  if (deal.value >= HIGH_VALUE_INR) score += 15
  return score
}

/** Short human reasons shown as chips ("why this deal is here"). */
export function priorityReasons(deal: Deal, timing: DealTiming): string[] {
  if (!isOpenStage(deal.stage)) return []
  const reasons: string[] = []
  if (timing.daysToClose < 0) reasons.push(`Overdue ${-timing.daysToClose}d`)
  else if (timing.daysToClose <= 2) reasons.push(timing.daysToClose === 0 ? 'Closes today' : `Closes in ${timing.daysToClose}d`)
  else if (timing.daysToClose <= 14) reasons.push(`Closes in ${timing.daysToClose}d`)
  if (timing.staleDays >= STALE_AFTER_DAYS) reasons.push(`Stale ${timing.staleDays}d`)
  if (deal.value >= HIGH_VALUE_INR) reasons.push('High value')
  return reasons
}
