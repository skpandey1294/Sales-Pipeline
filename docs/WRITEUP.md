# Sales Pipeline: write-up

A work queue for a 20-person sales team and about 50,000 deals, built with React 19, TypeScript and Zustand. A fake in-browser API supplies the data, the delays, the failed saves and the teammate activity. Run it with `npm install && npm run dev` and open http://localhost:5173, or use the [live app](https://skpandey1294.github.io/Sales-Pipeline-FE/). The sliders icon in the header opens Developer controls, where failure rate, conflict rate, latency and teammate edits per second can be changed while the app runs.

## What I built and why

A ranked work queue, not a board. The deal list is a virtualised table with fixed 56 px rows, so 50,000 deals scroll smoothly. A funnel strip above it shows count and value per stage and doubles as the stage filter. Each of the five complaints maps to one visible behaviour.

| Complaint | What the app does |
| --- | --- |
| Which deals to work on today | The **Today** view lists open deals that are overdue or close within 2 days, ranked by a priority score. Every row says why it is there: Overdue 45d, Stale 34d, High value. Closing soon, Stale and All deals are one click away. |
| A moved deal did not save and nobody told me | A move shows at once, then the server confirms. On failure the row rolls back and says Not saved, with Retry and Discard. The header adds N not saved with Retry all and Discard all. |
| Deals jump when teammates edit | The list order never changes by itself. Teammate edits wait behind an N updates from teammates, Apply pill. After Apply, each changed row shows who moved it and when. |
| Move thousands of old deals to Lost at quarter end | Filter with Quiet for 90+ days, press Ctrl/Cmd+A to select everything that matches, then Move to Lost. Above 1,000 deals a dialog shows a per-stage breakdown first. Saves run in chunks of 500, four at a time, with a progress bar and an Undo. Deals that were not moved can be listed with Show these N. |
| I cannot use a mouse for long | Every action has a key: arrows, Home/End, Space, Shift+arrows, Enter for details, 1 to 7 to move to a stage, m and q for the Move and Quiet menus, g to return to the list, z to undo, r and d to retry or discard, / to search, ? for the full list. |

## Key UX decisions and the alternatives I rejected

**1. The list holds still; teammates' changes wait behind a pill.** The row order is rebuilt only when I change a filter or sort, or press Apply. I rejected live re-sorting because a row that moves as the pointer reaches it causes mis-clicks and wrong moves. I also rejected applying changes on a timer, for the same reason. The cost is a slightly stale list, so the pill always shows how many updates are waiting.

**2. A ranked table with saved views, not a Kanban board.** With up to 10,000 deals in one stage, a column of cards is a long scroll, and it still does not say what to work on now. A ranked Today view does. The funnel strip keeps the stage-by-stage overview a board would give.

**3. Optimistic moves with a failure state that stays on screen.** The row updates at once and rolls back if the save fails. I rejected blocking the UI until the server answers, because a slow save would make every click feel broken. I rejected a toast that fades, because that is exactly how a failure goes unnoticed. I rejected silent auto-retry, because it could write a stale stage over a teammate's newer one. A failed move stays marked Not saved until the person retries or discards it.

## How failed saves and teammates' changes are handled

Every save carries the deal's version number, and the server answers for each deal separately. A failure is never silent: it ends in a Not saved row, the header pill and the result strip.

- **Whole request fails** (network error or 503): every deal in that chunk of up to 500 rolls back to its old stage and is marked Not saved.
- **One deal rejected inside a bulk save:** only that deal rolls back. The rest stay saved, and Show these N lists the ones that did not move.
- **A teammate edited the deal first (409):** the app adopts their current copy, so the row shows their stage, marked Not saved. The strip counts it as changed by a teammate. Retry re-applies my move on top of their version, and Discard leaves theirs in place.

Teammates' edits arrive through a live feed but never touch the table. They wait in a buffer and are counted on the pill, and only a newer version of a deal can replace mine. Apply merges everything in one pass and rebuilds the list once, so rows move together, at a moment I chose. The pill also says how many deals will leave the current view. Each affected row then says who moved it and when. Undo reverses a finished move, with the same failure handling.

## What I would do with more time, and what I left out

In order of impact:

- **Real conflict resolution.** Show both versions side by side with Keep mine and Keep theirs, instead of a Retry that lands on top of a teammate's change.
- **Request timeouts.** Today a call that never answers leaves the row on Saving indefinitely. It should fail after a limit and offer Retry.
- **A safer, longer-lived Undo.** The Undo button hides 8 seconds after a move, and it is not offered when any save in that move failed. Undo also reverses against the local copy of the deal, so if a teammate changed it since, it can overwrite their change or be rejected with only a bare Not saved. I would keep Undo until the next move and check versions first.
- **Faster Apply for huge queues.** Applying about 16,000 queued updates takes around 10 seconds. I would apply in slices and collapse repeated edits to the same deal.
- **A real backend contract.** Server-side filtering and paging, and a push channel in place of the simulated feed.
- **Smaller gaps.** A My deals toggle, a Today window that can be configured (it is fixed at 2 days), filters that survive a reload, and a screen-reader pass. ARIA roles and live regions are in place, but I have not tested with VoiceOver or NVDA.

Left out on purpose: drag-and-drop boards, and editing any field other than stage.
