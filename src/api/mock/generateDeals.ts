import type {
  Deal,
  DealId,
  DealOwner,
  DealStage,
  ISODate,
  ISODateTime,
  OwnerId,
} from '@/domain'
import {
  createWeightedPicker,
  logNormal,
  pick,
  randomInt,
  shuffle,
  type Random,
} from './rng'
import {
  COMPANY_PREFIXES,
  DEAL_TYPES,
  FIRST_NAMES,
  INDUSTRY_WORDS,
  LAST_NAMES,
  LEGAL_SUFFIXES,
  TIER_VALUE_MULTIPLIER,
  type CompanyTier,
} from './seedData'

const DAY_MS = 86_400_000

/** Funnel-shaped: many early-stage deals, progressively fewer later. */
const pickStage = createWeightedPicker<DealStage>([
  { value: 'new_lead', weight: 22 }, // ~11,000 deals: "some stages hold 10,000"
  { value: 'contacted', weight: 20 },
  { value: 'demo_done', weight: 15 },
  { value: 'proposal_sent', weight: 12 },
  { value: 'negotiation', weight: 11 },
  { value: 'won', weight: 12 },
  { value: 'lost', weight: 8 },
])

const pickDealType = createWeightedPicker(
  DEAL_TYPES.map((type) => ({ value: type, weight: type.weight })),
)

const pickTier = createWeightedPicker<CompanyTier>([
  { value: 'smb', weight: 50 },
  { value: 'midMarket', weight: 35 },
  { value: 'enterprise', weight: 15 },
])

/** Days from "now" that an open deal is expected to close, per stage. */
const OPEN_CLOSE_WINDOW: Readonly<
  Record<'new_lead' | 'contacted' | 'demo_done' | 'proposal_sent' | 'negotiation', readonly [number, number]>
> = {
  new_lead: [60, 270],
  contacted: [45, 200],
  demo_done: [30, 150],
  proposal_sent: [15, 110],
  negotiation: [1, 50],
}

/** Rupees per mock "unit" – seed medians were written in a smaller currency. */
const INR_SCALE = 80

interface Company {
  readonly name: string
  readonly tier: CompanyTier
}

export function generateOwners(count: number, random: Random): DealOwner[] {
  // Unique first/last combinations so names look like distinct people.
  const combos: [string, string][] = []
  for (const first of FIRST_NAMES) {
    for (const last of LAST_NAMES) combos.push([first, last])
  }
  return shuffle(random, combos)
    .slice(0, count)
    .map(([first, last], i) => ({
      id: `owner-${i + 1}` as OwnerId,
      name: `${first} ${last}`,
      email: `${first}.${last}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z.]/g, '') + '@salesco.example',
    }))
}

function generateCompanies(count: number, random: Random): Company[] {
  const seen = new Set<string>()
  const companies: Company[] = []
  while (companies.length < count) {
    const name = `${pick(random, COMPANY_PREFIXES)} ${pick(random, INDUSTRY_WORDS)} ${pick(random, LEGAL_SUFFIXES)}`
    if (seen.has(name)) continue
    seen.add(name)
    companies.push({ name, tier: pickTier(random) })
  }
  return companies
}

function roundValue(value: number): number {
  const clamped = Math.min(2_500_000, Math.max(1_000, value))
  const step = clamped >= 100_000 ? 1_000 : clamped >= 10_000 ? 500 : 100
  return Math.round(clamped / step) * step
}

function quarterLabel(isoDate: string): string {
  const month = Number.parseInt(isoDate.slice(5, 7), 10)
  return `Q${Math.ceil(month / 3)} ${isoDate.slice(0, 4)}`
}

/**
 * Generates internally consistent deals:
 *  - open deals close in the future, later for earlier stages
 *  - closed deals have a close date in the past
 *  - createdAt <= updatedAt <= now, and createdAt precedes the close date
 *  - value follows a log-normal distribution scaled by deal type and company
 *    size, so the data has realistic skew (many small, few very large)
 *  - companies repeat (renewals, expansions) at ~4 deals per account
 */
export function generateDeals(
  count: number,
  owners: readonly DealOwner[],
  random: Random,
  /** Reference "today", in epoch ms. Pass start-of-day for stable output. */
  now: number,
): Deal[] {
  const companies = generateCompanies(Math.max(1, Math.round(count / 4)), random)

  return Array.from({ length: count }, (_, i) => {
    const company = pick(random, companies)
    const type = pickDealType(random)
    const stage = pickStage(random)

    const value =
      roundValue(
        logNormal(random, type.medianValue * TIER_VALUE_MULTIPLIER[company.tier], type.sigma),
      ) * INR_SCALE

    let closeMs: number
    let createdMs: number
    let updatedMs: number

    if (stage === 'won' || stage === 'lost') {
      closeMs = now - randomInt(random, 0, 150) * DAY_MS
      createdMs = closeMs - randomInt(random, 21, 210) * DAY_MS
      updatedMs = Math.min(now, closeMs + randomInt(random, 0, 2) * DAY_MS)
    } else {
      const [minDays, maxDays] = OPEN_CLOSE_WINDOW[stage]
      if (random() < 0.1) {
        // ~10% of open deals are overdue – realistic, and gives "Today" real content.
        closeMs = now - randomInt(random, 1, 45) * DAY_MS
        createdMs = closeMs - randomInt(random, 10, 120) * DAY_MS
      } else {
        closeMs = now + randomInt(random, minDays, maxDays) * DAY_MS
        createdMs = now - randomInt(random, 3, 240) * DAY_MS
      }
      updatedMs = createdMs + Math.floor(random() * (now - createdMs))
    }

    const expectedCloseDate = new Date(closeMs).toISOString().slice(0, 10)

    return {
      id: `deal-${i + 1}` as DealId,
      name: `${company.name} – ${type.label} (${quarterLabel(expectedCloseDate)})`,
      value,
      stage,
      ownerId: pick(random, owners).id,
      expectedCloseDate: expectedCloseDate as ISODate,
      createdAt: new Date(createdMs).toISOString() as ISODateTime,
      updatedAt: new Date(updatedMs).toISOString() as ISODateTime,
      version: 1,
    }
  })
}
