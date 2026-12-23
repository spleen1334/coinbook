# Coin Book — Expense Ledger (React + PWA)

A ledger-styled expense tracker with multi-currency support, EN/SR/RU UI text, day/week/month/year views, a category donut chart, month-on-month and year-on-year spending trends with category filters, CSV import/export, legacy JSON import, full backup and restore, and configurable number formatting. Data stays in the browser (IndexedDB, with a `localStorage` fallback/migration path).

The app is a Vite + React Progressive Web App using `vite-plugin-pwa`. It can be built as a static site and installed from HTTPS or localhost.

## Commands

Requires Node 20.19+ (developed against 26.1.0 — see `.nvmrc`, run `nvm use` to match).

```bash
npm install
npm run dev
npm run build
npm run preview
```

Quality/formatting commands:

```bash
npm run lint
npm run lint:fix
npm run format
npm run format:check
npm run fix           # lint:fix + format; routine automatic repairs
npm run test          # Vitest, run once
npm run test:watch    # Vitest, watch mode
npm run verify:mobile # browser smoke tests (requires Playwright Chromium)
npm run verify:pwa    # builds root + /coinbook/ base paths, checks PWA artifacts
npm run check         # format:check + lint + test + verify:pwa — the full local gate
```

GitHub Pages project-site deployment:

```bash
npm run build:pages
npm run deploy
```

## Project structure

```text
coinbook-pwa/
  index.html            Vite entry HTML
  vite.config.js         Vite, React, PWA manifest/service worker config
  vitest.config.js        Vitest config (src/**/*.test.js)
  scripts/
    verify-pwa-build.mjs  Builds both base paths, checks manifest/SW/icons/asset paths
    verify-mobile.mjs     Mobile browser, storage recovery, and offline smoke tests
  public/icons/          PWA icons
  src/
    main.jsx             React root
    App.jsx               Class app shell: state, persistence hookup, event handlers, screen orchestration
    selectors/             Pure expense selection and per-App cached view models
    components/            Mostly presentational screens and shared UI pieces; AddSheet owns transient viewport/focus UI state
    App.css                Ordered stylesheet imports
    styles/                Global, screen, and animation styles
    domain/                Pure expense operations
    hooks/                 Transient sheet viewport behavior
    data/                  Static categories, translations, seed entries
    persistence/            IndexedDB/localStorage load/save + validation of stored records
    importExport/           Backup, legacy JSON and CSV transfer helpers
    utils/                  Shared helpers: dates, money, CSV, downloads, category colors, input validation
    **/*.test.js             Vitest unit tests, co-located with the modules they cover
  docs/deployment.md      GitHub Pages and PWA deployment notes
```

`App.jsx` owns state, lifecycle, and event handlers. Pure filtering and totals live in `selectors/expenseData.js`; `selectors/getViewData.js` builds the render models. Per-App caches reuse results across animation and toast updates, and only the active screen and open editor build expensive view models. Ledger swipe state is local to the active row. Keep state updates immutable and update `VIEW_STATE_KEYS` plus its invalidation tests when a view model starts reading another state field. Calendar bounds are recalculated on access. Memo suggestions are indexed by expense history and capped at twelve matches. `AddSheet` and `SettingsScreen` take focused props/callbacks; several shell and modal components still receive app, state, or view-model objects.

## Data and storage

- Saves try IndexedDB first, with a `localStorage` fallback under the same `coinbook_v1_state` key when the browser can safely coordinate writes across tabs. On load, a fallback takes precedence when it descends from the current IndexedDB snapshot or both copies are from an older unversioned release. The next successful IndexedDB save migrates it back; fallback cleanup happens only after the write commits. If another tab has saved newer data, the app stops saving in this tab and asks you to export unsaved changes from Settings before reloading. Other save failures keep a warning visible with retry and full backup controls.
- If the app can't establish which saved snapshot to trust, it shows Retry instead of opening the demo ledger. It doesn't save anything until loading succeeds. Legacy partial snapshots without an expenses array open an empty ledger; demo entries appear only when storage is confirmed empty.
- Stored state includes expenses, categories, language, currency, rates, number format, list grouping, sort directions, and selected period.
- Add/edit submissions validate amounts, dates, recurrence settings, and the 300-character note limit before changing expenses. Amounts are rounded to two decimal places, matching reload normalization; invalid submissions keep the sheet open. Stored display settings are validated and partial number formats receive defaults.
- Every persisted expense/category record is validated on load (`src/utils/validate.js` + `src/persistence/localState.js`): invalid dates, non-positive amounts, and unrecognized colors are dropped or self-healed rather than trusted as-is.
- Category colors are derived deterministically from the category name (`hashCatColor` in `src/utils/coin.js`), not from array position — the same name always produces the same color, and previously auto-colored or corrupted colors self-heal on the next load.
- Full backup files include expenses, categories, and application settings. Restoring a validated backup replaces current data after confirmation. Legacy JSON files with `{ categories, expenses }` remain supported as additive imports.
- CSV import/export columns are `date,category,amount,note`.
- Full backup restores and JSON/CSV imports above 10 MiB require confirmation so large exported ledgers can still be restored. Recurring schedules are limited to 520 occurrences; larger schedules are rejected in full.
- Imports require valid `YYYY-MM-DD` expense dates. CSV amounts and JSON amount strings must use digits with an optional `.` followed by fractional digits (e.g. `12.50`); surrounding whitespace is ignored. Commas, signs, and exponents are not accepted in amount strings. JSON numbers may use exponent notation. Amounts must be positive, no greater than 1 trillion, and round to at least `0.01`. An invalid expense rejects the entire file.

## Testing

`npm test` runs the Vitest suite covering:

- Input validation (`utils/validate.js`): dates, amounts, notes, colors, ids
- Period/date range and label math (`utils/period.js`, `utils/date.js`)
- CSV parsing and formula-injection escaping (`utils/csv.js`)
- Category merge/dedup, including prototype-pollution and unsafe-id handling (`importExport/categoryMerge.js`)
- CSV transfer round-trips, legacy JSON imports, and full backup restore (`importExport/`)
- Persisted-state normalization, including IndexedDB failure fallback to localStorage and localStorage-to-IndexedDB migration (`persistence/localState.js`)
- App submission/reload round trips, imported category labels, and unsuccessful-save feedback (`App.test.js`)
- Expense search, grouping/sort order, totals, and cache invalidation, including calendar rollover (`selectors/`)

There is no CI — `npm run check` (or just `npm test`) is the local gate before deploying. `npm run verify:pwa` additionally builds the app for both the root and `/coinbook/` base paths and checks the PWA artifacts (manifest, service worker, icons, no duplicate manifest tags, locally bundled precached fonts, correctly-rooted asset paths).

For browser smoke tests, install Chromium once with `PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install --only-shell chromium`, then run `npm run verify:mobile`. The script uses a fresh temporary build and isolated browser contexts for 390×844, 320×640 and desktop shell checks. It exercises search/edit, chart filtering, spending trends, touch swipes, recurrence previews, viewport resizing, backup restore, category management, offline reload and failed-save recovery.

## Documentation

- [Deployment](docs/deployment.md)
- [Quality-improvement status](plan.md)
- [Open feature work](TODO.md)

## Notes

- Formatting uses Prettier: single quotes, semicolons, no trailing commas, 120-character print width.
- Accessibility (keyboard navigation, dialog semantics, accessible chart alternatives) is a known gap, intentionally deferred — see `plan.md`.
- GitHub Pages project builds require `VITE_BASE_PATH=/coinbook/`; see deployment docs for root/custom-domain notes.
- Dependency audit on 2026-12-23: production dependencies have no reported vulnerabilities. Compatible fixes removed the Vite, cross-spawn, semver and Terser advisories. Four moderate build-tool findings remain in the PWA/Workbox chain (`glob`, `minimatch` and dependent packages); the suggested PWA downgrade was avoided.
