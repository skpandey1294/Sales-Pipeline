// Intl formatters are expensive to construct – create once, reuse for every row.
// en-IN gives Indian digit grouping: ₹5,00,000.
const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const date = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

const integer = new Intl.NumberFormat('en-IN')

// Indian compact denominators
const CRORE = 1_00_00_000 // 10^7
const LAKH  = 1_00_000    // 10^5
// Plain number formatter for the coefficient (e.g. 460.4, 1,730, 21,600)
const indNumber = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 })

const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' })

const dateTime = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
})

export const formatCurrency = (value: number): string => currency.format(value)

/**
 * Formats a rupee amount in Cr or L, always using those units directly so
 * "KCr" and "LCr" can never appear. The CLDR compact notation for en-IN
 * switches to "KCr" at 10^10 (1,000 Cr), which this avoids.
 *   4.604e9  → "₹460.4Cr"
 *   1.73e10  → "₹1,730Cr"
 *   5_00_000 → "₹5L"
 */
export function formatCompactCurrency(value: number): string {
  if (Math.abs(value) >= CRORE) return `₹${indNumber.format(value / CRORE)}Cr`
  if (Math.abs(value) >= LAKH)  return `₹${indNumber.format(value / LAKH)}L`
  return currency.format(value)
}

export const formatCount = (value: number): string => integer.format(value)

/** Formats an ISO calendar date (`YYYY-MM-DD`) without timezone drift. */
export const formatDate = (isoDate: string): string =>
  date.format(new Date(`${isoDate}T00:00:00Z`))

/** Formats an ISO timestamp as a clock time, e.g. "2:14 PM". */
export const formatTime = (isoDateTime: string): string => time.format(new Date(isoDateTime))

/** Formats an ISO timestamp with its date, for entries that may be days old, e.g. "1 Dec, 2:14 PM". */
export const formatDateTime = (isoDateTime: string): string => dateTime.format(new Date(isoDateTime))
