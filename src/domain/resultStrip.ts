import { STAGE_LABELS } from './deal'
import type { Operation } from './operation'

const MAX_NAME = 28

const ellipsize = (name: string): string =>
  name.length > MAX_NAME ? `${name.slice(0, MAX_NAME - 1)}…` : name

/** What the strip should say, and which buttons apply (a button's label doubles as its visibility flag). */
export interface StripView {
  readonly text: string
  readonly tone: 'progress' | 'success' | 'error' | 'info'
  readonly progress: { readonly value: number; readonly max: number } | null
  readonly undo: string | null
  readonly retry: string | null
  readonly discard: string | null
  readonly showFailed: string | null
  readonly dismiss: boolean
}

const base: StripView = {
  text: '', tone: 'info', progress: null,
  undo: null, retry: null, discard: null, showFailed: null, dismiss: false,
}

/** Pure text + actions for the one most recent move. The hook supplies data, this supplies words. */
export function describeOperation(op: Operation): StripView {
  const total = op.moves.length
  const toLabel = op.to !== null ? ` to ${STAGE_LABELS[op.to]}` : ''
  const subject = total === 1 ? ellipsize(op.dealName ?? 'deal') : `${total} deals`
  const failCount = op.failedIds.length + op.conflictIds.length

  if (op.status === 'saving') {
    return total === 1
      ? { ...base, text: `Moving ${subject}${toLabel}…`, tone: 'progress' }
      : {
          ...base,
          text: `Moving ${total} deals${toLabel}: ${op.settled} of ${total} saved`,
          tone: 'progress',
          progress: { value: op.settled, max: total },
        }
  }

  if (op.status === 'discarded') {
    return {
      ...base,
      text: `${op.savedIds.length} deals moved${toLabel}. ${failCount} could not be moved and went back to their old stage.`,
      tone: 'error',
      showFailed: `Show these ${failCount}`,
      dismiss: true,
    }
  }

  if (op.status === 'failed') {
    return total === 1
      ? { ...base, text: `Could not move ${subject}${toLabel}`, tone: 'error', retry: 'Retry', discard: 'Discard' }
      : {
          ...base,
          text: `Moved ${total} deals${toLabel}: ${op.savedIds.length} saved, ${failCount} not saved`,
          tone: 'error',
          retry: `Retry ${failCount}`,
          discard: `Discard ${failCount}`,
          showFailed: `Show these ${failCount}`,
          dismiss: true,
        }
  }

  // done
  return total === 1
    ? { ...base, text: `Moved ${subject}${toLabel}. Saved.`, tone: 'success', undo: 'Undo', dismiss: true }
    : { ...base, text: `${total} deals moved${toLabel}`, tone: 'success', undo: 'Undo this move', dismiss: true }
}

/** A move that never ran (still saving, or already there) must still say so, not disappear silently. */
export function describeNotice(message: string): StripView {
  return { ...base, text: message, tone: 'info', dismiss: true }
}
