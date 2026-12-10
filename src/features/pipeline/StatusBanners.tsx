import { useDealsStore } from '@/store/dealsStore'
import { formatCount } from '@/utils/format'

/** Pill shown while some deal failed to save; lets the user retry or discard all at once. */
export function NotSavedPill() {
  const ops = useDealsStore((s) => s.ops)
  const failed = ops.filter((op) => op.status === 'failed')
  const count = failed.reduce((n, op) => n + op.failedIds.length + op.conflictIds.length, 0)
  if (count === 0) return null

  const { retryAllFailed, discardAllFailed } = useDealsStore.getState()
  return (
    <div role="status" className="not-saved">
      <span>{formatCount(count)} not saved</span>
      <button type="button" onClick={() => void retryAllFailed()}>Retry all</button>
      <button type="button" onClick={discardAllFailed}>Discard all</button>
    </div>
  )
}

/** Chip shown while the table is restricted to "Show these F" from the last move. */
export function OnlyIdsChip() {
  const onlyIds = useDealsStore((s) => s.onlyIds)
  const setOnlyIds = useDealsStore((s) => s.setOnlyIds)
  if (onlyIds === null) return null

  return (
    <div role="status" className="only-ids-chip">
      <span>Not moved in the last move: {formatCount(onlyIds.length)} deals</span>
      <button type="button" aria-label="Clear this filter" onClick={() => setOnlyIds(null)}>×</button>
    </div>
  )
}
