import type { ChangeEvent } from 'react'
import { MOVE_SELECT_ID } from '@/constants/pipeline'
import { DEAL_STAGES, isDealStage, STAGE_LABELS } from '@/domain'
import { requestMove } from '@/store/actions'
import { useDealsStore } from '@/store/dealsStore'
import { selectedCount, useSelectionStore } from '@/store/selectionStore'
import { formatCount } from '@/utils/format'

interface BulkBarProps {
  /** hint: shows "Nothing selected" text when count=0, null otherwise.
   *  bar (default): shows the dark action bar only when count>0. */
  readonly mode?: 'hint' | 'bar'
}

export function BulkBar({ mode = 'bar' }: BulkBarProps) {
  const viewLength = useDealsStore((s) => s.viewIds.length)
  const count = useSelectionStore((s) => selectedCount(s, viewLength))
  const selMode = useSelectionStore((s) => s.mode)

  const onMove = (event: ChangeEvent<HTMLSelectElement>) => {
    const stage = event.target.value
    event.target.value = ''
    if (isDealStage(stage)) requestMove(stage)
  }

  const selection = useSelectionStore.getState

  if (mode === 'hint') {
    return count > 0 ? null : (
      <span className="selection-hint">
        Nothing selected. Space selects the focused deal.
      </span>
    )
  }

  if (count === 0) {
    // Keep select in DOM so the M key shortcut can always focus it.
    return (
      <select
        id={MOVE_SELECT_ID}
        className="sr-only"
        defaultValue=""
        onChange={onMove}
        aria-label="Move focused deal to stage"
      >
        <option value="" disabled>Choose stage…</option>
        {DEAL_STAGES.map((stage, i) => (
          <option key={stage} value={stage}>{i + 1}. {STAGE_LABELS[stage]}</option>
        ))}
      </select>
    )
  }

  return (
    <div role="region" aria-label="Bulk actions" className="bulkbar">
      <span className="bulkbar__count" role="status">
        {formatCount(count)} selected
      </span>

      {selMode === 'ids' && count < viewLength && (
        <button
          type="button"
          className="bulkbar__select-all"
          onClick={() => selection().selectAllMatching()}
        >
          Select all {formatCount(viewLength)} deals in this view
        </button>
      )}

      <div className="bulkbar__right">
        <div className="bulkbar__move-wrap">
          <label htmlFor={MOVE_SELECT_ID} className="bulkbar__move-btn">
            Move to… <kbd>M</kbd>
          </label>
          <select
            id={MOVE_SELECT_ID}
            className="bulkbar__move-select"
            defaultValue=""
            onChange={onMove}
          >
            <option value="" disabled>Choose stage…</option>
            {DEAL_STAGES.map((stage, i) => (
              <option key={stage} value={stage}>{i + 1}. {STAGE_LABELS[stage]}</option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="bulkbar__clear"
          onClick={() => selection().clear()}
        >
          Clear <kbd>Esc</kbd>
        </button>
      </div>
      <span className="bulkbar__row-hint">
        Row stage menus and Details are off while several deals are selected. Use Move to…
      </span>
    </div>
  )
}
