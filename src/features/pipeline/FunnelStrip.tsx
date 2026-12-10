import { DEAL_STAGES, STAGE_LABELS, funnelTotals, type DealStage } from '@/domain'
import { useDealsStore } from '@/store/dealsStore'
import { formatCompactCurrency, formatCount } from '@/utils/format'

/**
 * Funnel summary AND stage filter in one. Each chip shows how many deals it
 * would reveal under the other active filters, so it doubles as an overview
 * of the whole pipeline (the job a Kanban board's columns would do).
 */
export function FunnelStrip() {
  const funnel = useDealsStore((s) => s.funnel)
  const active = useDealsStore((s) => s.filters.stage)
  const setFilters = useDealsStore((s) => s.setFilters)

  const toggle = (stage: DealStage | null) => setFilters({ stage: stage === active ? null : stage })
  const totals = funnelTotals(funnel)

  return (
    <div role="group" aria-label="Filter by stage" className="funnel">
      <button type="button" className="funnel__chip" aria-pressed={active === null} onClick={() => toggle(null)}>
        <span className="funnel__name">All stages</span>
        <span className="funnel__count">{formatCount(totals.count)}</span>
        <span className="funnel__value">{formatCompactCurrency(totals.value)}</span>
      </button>
      {DEAL_STAGES.map((stage) => {
        const { count, value } = funnel[stage]
        return (
          <button
            key={stage}
            type="button"
            className="funnel__chip"
            data-stage={stage}
            aria-pressed={active === stage}
            onClick={() => toggle(stage)}
          >
            <span className="funnel__name">{STAGE_LABELS[stage]}</span>
            <span className="funnel__count">{formatCount(count)}</span>
            <span className="funnel__value">{formatCompactCurrency(value)}</span>
          </button>
        )
      })}
    </div>
  )
}
