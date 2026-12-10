# Sales Pipeline

- **Live app:** https://skpandey1294.github.io/Sales-Pipeline/

- **Screen recording:** https://drive.google.com/file/d/106qGGaHKBV0CDJZYf9MjiS-nuq-jXuiC/view?usp=sharing

**Write-up:** (what/why, UX decisions, failure handling, what's next): [`docs/WRITEUP.md`](docs/WRITEUP.md)

A work queue for a 20-person sales team and ~50,000 deals. React 19 + TypeScript + Zustand, no real backend: a fake in-browser API supplies the data, delays, failures and teammate activity.

```bash
npm install && npm run dev      # then open http://localhost:5173
```

## What you get

- **"What do I work on today?"** Saved views (Today / Closing soon / Stale / All deals) sorted by a priority score. Every row shows why it is there (`Overdue 45d`, `Stale 34d`, `High value`).
- **Funnel strip** with deal count and value per stage; click a stage to filter.
- **Won in green, Lost in red.** Stage dropdowns, funnel chips and the details panel all carry the accent.
- **Move one or thousands.** Stage dropdown per row, or select (Space, Shift+arrows, Ctrl/Cmd+A = everything matching) and bulk-move. More than 1,000 deals asks to confirm with a per-stage breakdown. Saves go in chunks of 500 (four at a time) with a progress bar.
- **Failures are never silent.** Each row says "Not saved" (and rolls back its stage). The "N not saved" pill in the header lets you Retry all or Discard all at once. The result strip above the table shows progress while saving, then either Retry / Discard / Show these N (if some saves failed) or **Undo this move** (if everything saved). A clean success strip hides itself after 8 seconds, and Undo goes with it, unless the mouse is over the strip.
- **Teammates don't move your list.** Their edits wait in a "N updates from teammates · Apply" pill — nothing changes until you open it and press Apply, which shows "`<Name>` moved this · time" on every affected row.
- **Details panel.** Press Enter on a row (or click Details) to see amount, owner, expected close, a stage dropdown with an optional reason field, and the full stage-change history. Esc returns focus to the row.
- **Quiet for filter.** Shows only deals not touched for 30, 60 or 90+ days — useful for surfacing neglected leads.
- **Keyboard only.** Press `?` in the app for the full list.

| Key | Action |
| --- | --- |
| Arrows, Home/End, PageUp/Down | Move between rows |
| Space | Select / unselect the focused row |
| Enter | Open the focused deal's details |
| Shift + ↑ / ↓ | Extend the selection |
| Ctrl/Cmd + A | Select all matching deals |
| 1 to 7 | Move focused / selected deals to that stage |
| m | Jump to "Move to" and pick a stage |
| q | Jump to "Quiet for" and pick a duration |
| z or Ctrl/Cmd + Z | Undo the last move (while the Undo strip is showing) |
| r | Retry all failed saves |
| d | Discard all failed saves |
| / | Search (Enter or Esc in the search box returns to the list) |
| g | Jump back to the list from anywhere |
| Esc | Clear selection, cancel, or dismiss the result strip |
| ? | Shortcut help |

## Developer controls (sliders icon in the header)

Click the sliders icon (top-right of the header) to open the simulation panel. Controls: read latency, save latency min/max, save failure %, read failure %, teammate edits per second, conflict %, per-deal bulk failure %, pause/resume teammate changes, a "Burst: 1,000 teammate edits" button, Reset counters, Reset all deals, and live stats (save requests, successes, failures, conflicts, long main-thread tasks).

Defaults: save failure 10%, read failure 2%, conflict 5%, per-deal bulk failure 1%, 3 teammate edits per second, save latency 300 to 1,500 ms. To try the happy path set the failure rates to 0; to watch failed saves set "save failure" to 100.

## Scripts

| Command | What |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Typecheck + production build |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (merge rules, priority, bulk partial failure, rollback, undo, conflicts) |
| `npm run e2e` | Browser smoke test against the running dev server (needs Chrome) |

## Code map

```
src/domain     types, priority score, view/filter/sort (pure, tested)
src/store      Zustand: deals + operations, selection, ui
src/api        dealService (swap point for a real backend) + api/mock (fake server)
src/features/pipeline   table, funnel, toolbar, bulk bar, result strip, keyboard
src/components/common   VirtualList (windowing + keyboard), announcer
src/dev        fake API control panel
```
