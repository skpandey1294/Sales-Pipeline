import { DEAL_STAGES, STAGE_LABELS } from '@/domain'
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format'
import { useDealPanel } from './useDealPanel'

/**
 * Right-side panel for one deal: facts, a stage select (with an optional
 * reason) and its move history. Esc closes it and returns focus to the row.
 */
export function DealPanel() {
  const { dialogRef, deal, ownerName, touchedBy, reason, setReason, onStage, history, onClose } =
    useDealPanel()

  return (
    <dialog
      ref={dialogRef}
      className="deal-panel"
      aria-labelledby="deal-panel-title"
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) dialogRef.current?.close() }}
    >
      {deal && (
        <>
          <div className="deal-panel__head">
            <div className="deal-panel__head-text">
              <h2 id="deal-panel-title" className="deal-panel__name">{deal.name}</h2>
              {touchedBy && (
                <p className="deal-panel__subtitle" role="status">
                  Last changed by {touchedBy.actorName} just now
                </p>
              )}
              {!touchedBy && history.status === 'success' && history.rows.length > 0 && (
                <p className="deal-panel__subtitle">
                  Last changed by {history.rows[0]!.actorName} on {formatDateTime(history.rows[0]!.at)}
                </p>
              )}
            </div>
            <button
              type="button"
              className="deal-panel__close"
              aria-label="Close details (Esc)"
              onClick={() => dialogRef.current?.close()}
            >
              <span aria-hidden="true">X</span>
            </button>
          </div>

          <div className="deal-panel__body">
            <dl className="deal-panel__facts">
              <div className="deal-panel__fact">
                <dt>Amount</dt>
                <dd>{formatCurrency(deal.value)}</dd>
              </div>
              <div className="deal-panel__fact">
                <dt>Owner</dt>
                <dd>{ownerName ?? '—'}</dd>
              </div>
              <div className="deal-panel__fact">
                <dt>Expected close</dt>
                <dd>{formatDate(deal.expectedCloseDate)}</dd>
              </div>
            </dl>

            <div className="deal-panel__field">
              <label className="deal-panel__field-label" htmlFor="deal-panel-stage">Stage</label>
              <select id="deal-panel-stage" value={deal.stage} data-stage={deal.stage} onChange={onStage}>
                {DEAL_STAGES.map((stage) => (
                  <option key={stage} value={stage}>{STAGE_LABELS[stage]}</option>
                ))}
              </select>
              <p className="deal-panel__hint">Changes save right away. If one fails, it shows here with Retry.</p>
            </div>

            <div className="deal-panel__field">
              <label className="deal-panel__field-label" htmlFor="deal-panel-reason">Reason (optional)</label>
              <textarea
                id="deal-panel-reason"
                value={reason}
                rows={3}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Why is this deal moving?"
              />
              <p className="deal-panel__hint">Saved with the next stage change.</p>
            </div>

            <div>
              <h3 className="deal-panel__history-heading">History</h3>
              {history.status === 'loading' && <p>Loading history…</p>}
              {history.status === 'error' && (
                <p className="deal-panel__error">
                  Could not load history.{' '}
                  <button type="button" onClick={history.retry}>Retry</button>
                </p>
              )}
              {history.status === 'success' && (
                history.rows.length === 0 ? (
                  <p>No stage changes yet.</p>
                ) : (
                  <ul className="deal-panel__timeline">
                    {history.rows.map((row, i) => (
                      <li key={row.key} className={`deal-panel__event${i === 0 ? ' deal-panel__event--newest' : ''}`}>
                        <div className="deal-panel__event-title">{row.text}</div>
                        <div className="deal-panel__event-meta">
                          {row.actorName} · <time dateTime={row.at}>{formatDateTime(row.at)}</time>
                        </div>
                        {row.reason && (
                          <div className="deal-panel__event-reason">"{row.reason}"</div>
                        )}
                      </li>
                    ))}
                  </ul>
                )
              )}
            </div>
          </div>

          <footer className="deal-panel__footer">
            <span><kbd>Esc</kbd> close, focus goes back to the row</span>
            <span><kbd>Enter</kbd> open from a row</span>
          </footer>
        </>
      )}
    </dialog>
  )
}
