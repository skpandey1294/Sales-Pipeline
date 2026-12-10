import { BOARD_ID, HELP_ID } from '@/constants/pipeline'
import { SAVED_VIEWS, VIEW_LABELS } from '@/domain'
import { DevControlsButton } from '@/dev/DevControlsButton'
import { useLoadDeals } from '@/hooks/useLoadDeals'
import { useRealtimeDeals } from '@/hooks/useRealtimeDeals'
import { useDealsStore } from '@/store/dealsStore'
import { useUiStore } from '@/store/uiStore'
import { formatCount } from '@/utils/format'
import { BulkBar } from './BulkBar'
import { ConfirmMove } from './ConfirmMove'
import { DealPanel } from './DealPanel'
import { DealTable } from './DealTable'
import { FunnelStrip } from './FunnelStrip'
import { HeaderSearchBox } from './HeaderSearchBox'
import { PendingUpdates } from './PendingUpdates'
import { ResultStrip } from './ResultStrip'
import { ShortcutHelp } from './ShortcutHelp'
import { NotSavedPill, OnlyIdsChip } from './StatusBanners'
import { Toolbar } from './Toolbar'
import { useGridKeyboard } from './useGridKeyboard'

const BOTTOM_SHORTCUTS: readonly (readonly [string, string])[] = [
  ['↑ ↓', 'move'],
  ['Enter', 'open details'],
  ['Space', 'select'],
  ['Shift + ↑ ↓', 'select a range'],
  ['M', 'move to stage'],
  ['R', 'retry failed saves'],
  ['D', 'discard failed saves'],
  ['Esc', 'clear / cancel'],
  ['/', 'search'],
  ['?', 'all shortcuts'],
]

export function PipelinePage() {
  useLoadDeals()
  useRealtimeDeals()
  useGridKeyboard()

  const status = useDealsStore((s) => s.status)
  const error = useDealsStore((s) => s.error)
  const loaded = useDealsStore((s) => s.loadedCount)
  const shown = useDealsStore((s) => s.viewIds.length)
  const activeView = useDealsStore((s) => s.filters.view)

  return (
    <main id={BOARD_ID} tabIndex={-1} className="page" aria-busy={status === 'loading'}>
      <header className="page__header">
        {/* Left: title + tabs */}
        <div className="page__header-left">
          <h1 className="page__title">Pipeline</h1>
          <div role="group" aria-label="Saved views" className="views">
            {SAVED_VIEWS.map((view) => (
              <button
                key={view}
                type="button"
                className="views__tab"
                aria-pressed={activeView === view}
                onClick={() => useDealsStore.getState().setFilters({ view })}
              >
                {VIEW_LABELS[view]}
              </button>
            ))}
          </div>
          <span className="sr-only" role="status">
            {status === 'success' && `${formatCount(loaded)} deals loaded. Showing ${formatCount(shown)}.`}
          </span>
        </div>

        {/* Centre: search box */}
        <HeaderSearchBox />

        {/* Right: pills + shortcuts button */}
        <div className="page__header-right">
          {status === 'error' && (
            <span className="page__status--error" role="alert">
              Could not load: {error}
            </span>
          )}
          <NotSavedPill />
          <PendingUpdates />
          <button
            type="button"
            className="page__help"
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
            onClick={() => useUiStore.getState().setHelpOpen(true)}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <rect x="1.8" y="4" width="14.4" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6"/>
              <path d="M5 7.2h.01M8 7.2h.01M11 7.2h.01M14 7.2h.01M5 10.8h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
            </svg>
          </button>
          <DevControlsButton />
        </div>
      </header>

      <div className="page__content">
        <FunnelStrip />
        <Toolbar />
        <ConfirmMove />
        <OnlyIdsChip />

        <p id={HELP_ID} className="sr-only">
          Use arrow keys to move between deals, Space to select, Shift and arrows to select a range,
          number keys 1 to 7 to move to a stage, and question mark for all shortcuts.
        </p>

        {/* Pre-table row: selection hint (left) + result strip (right) */}
        <div className="pre-table">
          <BulkBar mode="hint" />
          <ResultStrip />
        </div>

        {/* Table + bulk bar wrapped so bulk bar attaches directly below */}
        <div className="deal-stack">
          <DealTable />
          <BulkBar />
        </div>
      </div>

      {/* Bottom shortcut hints */}
      <div className="shortcut-bar" aria-hidden="true">
        {BOTTOM_SHORTCUTS.map(([keys, label]) => (
          <span key={keys}><kbd>{keys}</kbd> {label}</span>
        ))}
      </div>

      <DealPanel />
      <ShortcutHelp />
    </main>
  )
}
