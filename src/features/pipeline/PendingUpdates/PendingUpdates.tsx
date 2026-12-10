import { useEffect, useRef } from 'react'
import { formatCount, formatCurrency, formatDate, formatTime } from '@/utils/format'
import { usePendingUpdates } from './usePendingUpdates'

/**
 * Header pill for teammate edits: "N updates from teammates · Apply".
 * Nothing on screen changes until the user opens it and presses Apply -
 * "Not now" just closes the list again, pending edits untouched.
 */
export function PendingUpdates() {
  const { pendingCount, open, rows, leavingCount, viewLabel, onToggle, onClose, onApply, onNotNow } =
    usePendingUpdates()
  const wrapperRef = useRef<HTMLDivElement>(null)

  // Close on outside click
  useEffect(() => {
    if (!open) return
    function onPointerDown(e: PointerEvent) {
      if (!wrapperRef.current?.contains(e.target as Node)) onClose()
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open, onClose])

  if (pendingCount === 0) return null

  return (
    <div className="pending-updates" ref={wrapperRef}>
      <button type="button" className="pending-updates__pill" aria-expanded={open} onClick={onToggle}>
        {formatCount(pendingCount)} update{pendingCount === 1 ? '' : 's'} from teammates · Apply
      </button>

      {open && (
        <div role="dialog" aria-label="Teammate updates" className="pending-updates__panel">
          <ul className="pending-updates__list">
            {rows.map((row) => (
              <li key={row.id}>
                <span className="pending-updates__who">{row.actorName}</span> changed{' '}
                <span className="pending-updates__deal">{row.dealName}</span>:{' '}
                {row.changes.map((change, i) => (
                  <span key={change.field}>
                    {i > 0 && ', '}
                    {change.field === 'stage' && `moved to ${change.label}`}
                    {change.field === 'value' && `value now ${formatCurrency(change.to)}`}
                    {change.field === 'expectedCloseDate' && `closes ${formatDate(change.to)}`}
                  </span>
                ))}{' '}
                <time dateTime={row.changedAt}>{formatTime(row.changedAt)}</time>
              </li>
            ))}
          </ul>

          {leavingCount > 0 && (
            <p className="pending-updates__leaving">
              {formatCount(leavingCount)} {leavingCount === 1 ? 'deal leaves' : 'deals leave'} {viewLabel} when applied.
            </p>
          )}

          <div className="pending-updates__actions">
            <button type="button" className="pending-updates__apply" onClick={onApply}>
              Apply {formatCount(pendingCount)} updates
            </button>
            <button type="button" className="pending-updates__not-now" onClick={onNotNow}>
              Not now
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
