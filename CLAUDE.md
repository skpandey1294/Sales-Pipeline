# Sales Pipeline: working rules

## Product rules

- Stack: React 19, TypeScript, Zustand, Vite. The fake server is in src/api/mock. `dealService` (src/api/dealService.ts) is the only place the app talks to a server.
- Do not rebuild what exists. Change the smallest set of files that does the job.
- The visible list is a snapshot: `viewIds` is rebuilt only when filters or sort change, or on Refresh. Live teammate updates must never reorder or remove rows under the user.
- Keep it fast with 50,000 deals: no extra work per row in render, no full scans per keystroke (search is debounced), counts computed in one pass.
- The server decides outcomes. The screen shows the optimistic move, then follows the server's answer per deal. No conflict-resolution screens.
- Every state is shown in text, not colour alone, and has a keyboard path. New keys go in useGridKeyboard.ts and ShortcutHelp.tsx.
- Tabs: the design screens show two tabs, Today and All deals. The app keeps four: Today, Closing soon, Stale and All deals. Closing soon and Stale work in the same way as the two in the design. Never remove a tab, and never change what a tab shows unless a prompt says so.

## Code structure (applies to every file you create or touch; do not refactor unrelated files)

- One component, one folder: `src/features/<feature>/<Name>/` holds `<Name>.tsx` (the view), `use<Name>.ts` (the hook), `index.ts` (re-export) and `<Name>.css` if it needs styles. A small child component used only by this one may live in the same folder.
- The component file only renders. It calls `use<Name>()` once and uses the values and handlers it returns. No business logic, no direct store access, no effects in the component.
- The hook holds the logic: store selectors, event handlers, derived values, effects. Pure rules (filtering, scoring, counting, text for a status) go in src/domain as plain functions with unit tests.
- Keep every file at about 80 to 100 lines. When a file would pass 100, split it by job (a hook into smaller hooks, a store into slices, a big component into child components) instead of adding more.
- One job per file, and the name says the job. No `utils` dumping ground. A hook used by several features stays in src/hooks.
- Import through the folder's `index.ts` and use the `@/` alias, never long relative paths.
- Tests sit next to the code they test.
- Moving a file into its own folder is done only when you are already changing that component, or when a refactor prompt asks for it. A refactor changes structure only: same behaviour, same tests passing.

## Every task

- After each task run: `npx tsc -b && npm run lint && npm test`, then start the app with `npm run dev` and check the change in the browser.
- Add or update a unit test whenever logic changes.
- Do not edit docs/WRITEUP.md unless asked. Commit once per task with a short message.
