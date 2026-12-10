import { useConfirmMove } from './useConfirmMove'

/** Native <dialog>: Esc cancels, the primary button holds focus so Enter confirms. */
export function ConfirmMove() {
  const { view, dialogRef, confirmRef, onConfirm, onCancel, onClose } = useConfirmMove()

  // "Already in Stage, skipped (N)" → { label: "Already in Stage, skipped", count: "N" }
  const skippedParts = view?.skippedText
    ? (() => {
        const m = view.skippedText.match(/^(.*)\s+\((\d+)\)$/)
        return m ? { label: m[1], count: m[2] } : { label: view.skippedText, count: '' }
      })()
    : null

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-label="Confirm bulk move"
      className="confirm-move"
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      {view && (
        <>
          <div className="confirm-move__header">
            <h2 className="confirm-move__title">{view.title}</h2>
            {view.skippedText && (
              <p className="confirm-move__subtitle">{view.skippedText}</p>
            )}
          </div>

          <ul className="confirm-move__breakdown" role="list">
            {view.rows.map((row) => {
              const sp = row.text.indexOf(' ')
              return (
                <li key={row.stage} className="confirm-move__breakdown-row">
                  <span>{row.text.slice(sp + 1)}</span>
                  <span className="confirm-move__breakdown-count">{row.text.slice(0, sp)}</span>
                </li>
              )
            })}
            {skippedParts && (
              <li className="confirm-move__breakdown-row confirm-move__breakdown-row--muted">
                <span>{skippedParts.label}</span>
                <span className="confirm-move__breakdown-count">{skippedParts.count}</span>
              </li>
            )}
          </ul>

          <p className="confirm-move__note">
            You can keep working while they save. Any that fail stay marked Not saved on their row, with Retry.
          </p>

          <footer className="confirm-move__footer">
            <button type="button" onClick={onCancel} className="confirm-move__cancel">
              Cancel <span className="confirm-move__key" aria-hidden="true">Esc</span>
            </button>
            <button ref={confirmRef} type="button" onClick={onConfirm} className="confirm-move__confirm">
              {view.confirmLabel} <span className="confirm-move__key confirm-move__key--primary" aria-hidden="true">Enter</span>
            </button>
          </footer>
        </>
      )}
    </dialog>
  )
}
