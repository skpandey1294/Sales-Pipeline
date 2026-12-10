import { useEffect, useRef } from 'react'
import { useUiStore } from '@/store/uiStore'

const SHORTCUTS: readonly (readonly [string, string])[] = [
  ['↑ / ↓', 'Previous / next deal'],
  ['Home / End', 'First / last deal'],
  ['Page Up / Page Down', 'Up / down one page'],
  ['Space', 'Select or unselect the focused deal'],
  ['Enter', "Open the focused deal's details"],
  ['Shift + ↑ / ↓', 'Extend the selection'],
  ['Ctrl/Cmd + A', 'Select all deals matching the filters'],
  ['Esc', 'Clear selection, cancel, or dismiss the move message'],
  ['1 – 7', 'Move selected (or focused) deals to that stage'],
  ['m', 'Jump to "Move to" and pick a stage'],
  ['q', 'Jump to "Quiet for" and pick a duration'],
  ['z  or  Ctrl/Cmd + Z', 'Undo the last move'],
  ['r', 'Retry all failed saves'],
  ['d', 'Discard all failed saves'],
  ['/', 'Search (Enter or Esc returns to the list)'],
  ['g', 'Jump back to the list from anywhere'],
  ['?', 'Show or hide this help'],
]

/** Native <dialog>: focus is trapped and Esc closes it for free. */
export function ShortcutHelp() {
  const open = useUiStore((s) => s.helpOpen)
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="help"
      aria-labelledby="help-title"
      onClose={() => useUiStore.getState().setHelpOpen(false)}
      onClick={(e) => { if (e.target === e.currentTarget) useUiStore.getState().setHelpOpen(false) }}
    >
      <div className="help__head">
        <h2 id="help-title" className="help__title">Keyboard shortcuts</h2>
        <p className="help__stages">
          Stages: 1 New Lead, 2 Contacted, 3 Demo Done, 4 Proposal Sent, 5 Negotiation, 6 Won, 7 Lost.
        </p>
      </div>

      <div className="help__body">
        <dl className="help__list">
          {SHORTCUTS.map(([keys, what]) => (
            <div key={keys}>
              <dt><kbd>{keys}</kbd></dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="help__footer">
        <button type="button" className="help__close" autoFocus onClick={() => useUiStore.getState().setHelpOpen(false)}>
          Close
        </button>
      </div>
    </dialog>
  )
}
