import type { Brand } from './brand'

export type DealId = Brand<string, 'DealId'>
export type OwnerId = Brand<string, 'OwnerId'>

/**
 * ISO calendar date (`YYYY-MM-DD`). Kept as a string so state stays
 * serializable and cheap for 50k records; fixed-width ISO strings also
 * compare correctly with plain `<` / `>`.
 */
export type ISODate = Brand<string, 'ISODate'>
export type ISODateTime = Brand<string, 'ISODateTime'>

/**
 * Funnel order, straight from the brief:
 * New Lead -> Contacted -> Demo Done -> Proposal Sent -> Negotiation -> Won / Lost.
 * `const` tuple + derived union (not `enum`: `erasableSyntaxOnly` is on).
 */
export const DEAL_STAGES = [
  'new_lead',
  'contacted',
  'demo_done',
  'proposal_sent',
  'negotiation',
  'won',
  'lost',
] as const

export type DealStage = (typeof DEAL_STAGES)[number]

export const STAGE_LABELS: Readonly<Record<DealStage, string>> = {
  new_lead: 'New Lead',
  contacted: 'Contacted',
  demo_done: 'Demo Done',
  proposal_sent: 'Proposal Sent',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
}

export function isDealStage(value: unknown): value is DealStage {
  return (DEAL_STAGES as readonly unknown[]).includes(value)
}

export function isOpenStage(stage: DealStage): boolean {
  return stage !== 'won' && stage !== 'lost'
}

export interface Deal {
  readonly id: DealId
  readonly name: string
  /** Value in INR. */
  readonly value: number
  readonly stage: DealStage
  /** Resolved through the normalized owners map (not embedded 50k times). */
  readonly ownerId: OwnerId
  readonly expectedCloseDate: ISODate
  readonly createdAt: ISODateTime
  readonly updatedAt: ISODateTime
  /**
   * Bumped by the server on every change. A save names the version the user
   * saw, so concurrent edits are detected (409) and stale updates ignored.
   */
  readonly version: number
}

export interface DealOwner {
  readonly id: OwnerId
  readonly name: string
  readonly email: string
}

/** Patch the client may send. Identity, timestamps and version are server-owned. */
export type UpdateDealInput = Partial<
  Omit<Deal, 'id' | 'createdAt' | 'updatedAt' | 'version'>
>

/* ------------------------------ views & sort ------------------------------ */

/** Saved views answer "which deals should I work on today?". */
export const SAVED_VIEWS = ['today', 'closing_soon', 'stale', 'all'] as const
export type SavedView = (typeof SAVED_VIEWS)[number]

export const VIEW_LABELS: Readonly<Record<SavedView, string>> = {
  today: 'Today',
  closing_soon: 'Closing soon',
  stale: 'Stale',
  all: 'All deals',
}

export const VIEW_HINTS: Readonly<Record<SavedView, string>> = {
  today: 'Open deals that are overdue or close within 2 days',
  closing_soon: 'Open deals closing within 14 days',
  stale: 'Open deals not touched for 14+ days',
  all: 'Every deal',
}

export type SortField = 'priority' | 'expectedCloseDate' | 'value' | 'name' | 'updatedAt' | 'ownerId'
export type SortDirection = 'asc' | 'desc'

export interface DealSort {
  readonly field: SortField
  readonly direction: SortDirection
}

export const SORT_LABELS: Readonly<Record<SortField, string>> = {
  priority: 'Priority',
  expectedCloseDate: 'Close date',
  value: 'Value',
  name: 'Name',
  updatedAt: 'Last updated',
  ownerId: 'Owner',
}

export function isSortField(value: string): value is SortField {
  return value in SORT_LABELS
}

/**
 * Column header click: same field flips direction, a new field starts ascending.
 */
export function toggleSort(current: DealSort, field: SortField): DealSort {
  if (current.field === field) {
    return { field, direction: current.direction === 'asc' ? 'desc' : 'asc' }
  }
  return { field, direction: 'asc' }
}

export interface DealFilters {
  /** Case-insensitive substring match on deal name. */
  readonly search: string
  readonly ownerId: OwnerId | null
  readonly stage: DealStage | null
  readonly view: SavedView
  /** Minimum days with no activity. 0 means no filter. */
  readonly quietDays: 0 | 30 | 60 | 90
}

export const QUIET_DAYS_OPTIONS = [0, 30, 60, 90] as const

export const QUIET_DAYS_LABELS: Readonly<Record<DealFilters['quietDays'], string>> = {
  0: 'Any time',
  30: '30+ days',
  60: '60+ days',
  90: '90+ days',
}

export const DEFAULT_FILTERS: DealFilters = {
  search: '',
  ownerId: null,
  stage: null,
  view: 'today',
  quietDays: 0,
}

export const DEFAULT_SORT: DealSort = { field: 'priority', direction: 'desc' }

export interface StageSummary {
  readonly count: number
  readonly value: number
}
