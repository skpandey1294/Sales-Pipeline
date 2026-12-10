import { useResultStrip } from './useResultStrip'

const OP_CLASS: Record<string, string> = {
  progress: 'op--saving',
  success: 'op--done',
  error: 'op--failed',
  info: 'op--done',
}

/**
 * One strip above the table reporting the latest move, one deal or many.
 * Reserves its height even when empty so the table never jumps.
 */
export function ResultStrip() {
  const { view, onMouseEnter, onMouseLeave, onFocus, onBlur, onUndo, onRetry, onDiscard, onShowFailed, onDismiss } =
    useResultStrip()

  return (
    <div className="result-strip" onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} onFocus={onFocus} onBlur={onBlur}>
      {view && (
        <div
          role={view.tone === 'error' ? 'alert' : 'status'}
          className={`result-strip__body result-strip__body--${view.tone} op ${OP_CLASS[view.tone] ?? ''}`}
        >
          <p className="result-strip__text op__text">{view.text}</p>
          {view.progress && (
            <progress max={view.progress.max} value={view.progress.value} aria-label="Save progress" />
          )}
          <div className="result-strip__actions">
            {view.undo && <button type="button" className="result-strip__btn result-strip__btn--primary" onClick={onUndo}>{view.undo}</button>}
            {view.retry && <button type="button" className="result-strip__btn result-strip__btn--primary" onClick={onRetry}>{view.retry}</button>}
            {view.discard && <button type="button" className="result-strip__btn result-strip__btn--danger" onClick={onDiscard}>{view.discard}</button>}
            {view.showFailed && <button type="button" className="result-strip__btn" onClick={onShowFailed}>{view.showFailed}</button>}
            {view.dismiss && <button type="button" className="result-strip__btn result-strip__btn--ghost" onClick={onDismiss}>Dismiss</button>}
          </div>
        </div>
      )}
    </div>
  )
}
