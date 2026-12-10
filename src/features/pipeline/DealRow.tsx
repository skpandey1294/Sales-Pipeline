import { memo, type ChangeEvent, type MouseEvent } from 'react'
import { virtualItemProps, type VirtualItemMeta } from '@/components/common/virtualItem'
import {
  DEAL_STAGES,
  isDealStage,
  STAGE_LABELS,
  type Deal,
  type DealId,
} from '@/domain'
import { priorityReasons, timingOf } from '@/domain/priority'
import { useDealsStore } from '@/store/dealsStore'
import { isSelected, useSelectionStore } from '@/store/selectionStore'
import { useUiStore } from '@/store/uiStore'
import { formatCurrency, formatTime } from '@/utils/format'

interface DealRowProps extends VirtualItemMeta {
  readonly id: DealId
  readonly matcher: (deal: Deal) => boolean
  readonly today: number
  readonly multiSelected: boolean
}

const noop = () => undefined

/**
 * One grid row. 8-column layout: checkbox | company | amount | owner | stage | why | status | details.
 */
export const DealRow = memo(function DealRow({
  id, index, setSize, tabIndex, matcher, today, multiSelected,
}: DealRowProps) {
  const deal = useDealsStore((s) => s.byId[id])
  const ownerName = useDealsStore((s) => (deal ? s.owners[deal.ownerId]?.name : undefined))
  const rowState = useDealsStore((s) => s.rowStatus[id])
  const touchedBy = useDealsStore((s) => s.remoteTouched[id])
  const selected = useSelectionStore((s) => isSelected(s, id))

  if (deal === undefined) return null

  const dashIdx = deal.name.indexOf(' – ')
  const dealTitle = dashIdx >= 0 ? deal.name.slice(0, dashIdx) : deal.name
  const dealSub = dashIdx >= 0 ? deal.name.slice(dashIdx + 3) : undefined

  const ghost = !matcher(deal)
  const reasons = priorityReasons(deal, timingOf(deal, today))

  const onCheckbox = (event: MouseEvent<HTMLInputElement>) => {
    const sel = useSelectionStore.getState()
    if (event.shiftKey) sel.extendTo(index)
    else sel.toggle(id, index)
    const row = event.currentTarget.closest<HTMLElement>('[role="row"]')
    row?.focus({ preventScroll: true })
  }

  const onStage = (event: ChangeEvent<HTMLSelectElement>) => {
    const next = event.target.value
    if (isDealStage(next)) void useDealsStore.getState().moveDeals([id], next)
  }

  const onDetails = () => useUiStore.getState().openDetails(id, index)

  const statusEl =
    rowState?.status === 'saving' ? (
      <span className="status-chip status-chip--saving">Saving…</span>
    ) : rowState?.status === 'failed' || rowState?.status === 'conflict' ? (
      <>
        <span className="status-chip status-chip--failed">Not saved</span>
        <button
          type="button"
          className="status-action"
          onClick={() => void useDealsStore.getState().retryAllFailed()}
        >Retry</button>
        <button
          type="button"
          className="status-action"
          onClick={() => useDealsStore.getState().discardAllFailed()}
        >Discard</button>
      </>
    ) : touchedBy ? (
      <span className="status-chip status-chip--teammate">
        {touchedBy.actorName} moved this · {formatTime(touchedBy.at)}
      </span>
    ) : ghost ? (
      <span className="status-chip status-chip--muted">No longer matches filters</span>
    ) : null

  const className = [
    'row',
    selected && 'row--selected',
    ghost && 'row--ghost',
    rowState && `row--${rowState.status}`,
    touchedBy && 'row--touched',
  ].filter(Boolean).join(' ')

  return (
    <div
      {...virtualItemProps({ index, setSize, tabIndex }, 'row')}
      aria-rowindex={index + 2}
      aria-selected={selected}
      aria-busy={rowState?.status === 'saving'}
      className={className}
      onFocus={() => useSelectionStore.getState().setFocused(id)}
    >
      {/* 1: Select */}
      <div role="gridcell" className="cell cell--check">
        <input
          type="checkbox"
          tabIndex={-1}
          checked={selected}
          onChange={noop}
          onClick={onCheckbox}
          aria-label={`Select ${deal.name}`}
        />
      </div>

      {/* 2: Company */}
      <div role="gridcell" className="cell cell--name" title={deal.name}>
        <span className="name__title">{dealTitle}</span>
        {dealSub && <span className="name__sub">{dealSub}</span>}
      </div>

      {/* 3: Amount */}
      <div role="gridcell" className="cell cell--num">{formatCurrency(deal.value)}</div>

      {/* 4: Owner */}
      <div role="gridcell" className="cell">{ownerName ?? '—'}</div>

      {/* 5: Stage */}
      <div role="gridcell" className="cell">
        <select
          aria-label={`Stage of ${deal.name}`}
          value={deal.stage}
          data-stage={deal.stage}
          tabIndex={tabIndex}
          disabled={multiSelected}
          onChange={onStage}
        >
          {DEAL_STAGES.map((stage) => (
            <option key={stage} value={stage}>{STAGE_LABELS[stage]}</option>
          ))}
        </select>
      </div>

      {/* 6: Why it is here */}
      <div role="gridcell" className="cell cell--reasons">
        {reasons.map((reason) => (
          <span key={reason} className="chip">{reason}</span>
        ))}
      </div>

      {/* 7: Status */}
      <div role="gridcell" className="cell cell--status">{statusEl}</div>

      {/* 8: Details */}
      <div role="gridcell" className="cell cell--details">
        <button type="button" tabIndex={tabIndex} disabled={multiSelected} onClick={onDetails}>
          Details
        </button>
      </div>
    </div>
  )
})
