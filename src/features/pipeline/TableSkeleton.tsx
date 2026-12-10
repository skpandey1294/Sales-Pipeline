import { ROW_HEIGHT } from '@/constants/pipeline'

const SKELETON_ROWS = 8
/** One per column in DealTable's header; widths only, no content. */
const SKELETON_CELLS = ['cell--check', '', '', 'cell--num', '', '', 'cell--reasons', 'cell--status']

/**
 * Stands in for rows while the first page is loading. Reuses the `.row`
 * grid so column widths, and each row's height, match the real rows exactly -
 * nothing shifts once data replaces it.
 */
export function TableSkeleton() {
  return (
    <div className="table__skeleton">
      <p className="sr-only" role="status">Loading deals…</p>
      {Array.from({ length: SKELETON_ROWS }, (_, i) => (
        <div key={i} aria-hidden="true" className="row row--skeleton" style={{ height: ROW_HEIGHT }}>
          {SKELETON_CELLS.map((extra, j) => (
            <div key={j} className={`cell ${extra}`}>
              <span className="skeleton-bar" />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
