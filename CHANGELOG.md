# Changelog

All notable changes to this project are documented here.

## [1.7.0] - 2026-12-23

### Added

- Open Spending Trends from Chart for month-on-month and year-on-year comparisons, six-month and grouped annual charts, percentage changes, and searchable category filters with dual-bar category comparisons.

### Changed

- Extend phone browser smoke checks to cover undo, full backup and restore, category management, and spending trends.

## [1.6.0] - 2026-12-23

### Added

- Manage categories from Settings with rename, custom colors, merge, archive, and unarchive. Archived categories retain their historical expenses.

### Changed

- Preserve category management metadata in local storage, full backups, and legacy JSON imports.

## [1.5.0] - 2026-12-23

### Added

- Create and restore a versioned full backup of the ledger, categories, and application settings, with validation and confirmation before replacement.

### Changed

- Replace standalone JSON export with full backup creation. Legacy JSON imports and CSV import/export remain available.
- Keep full backups available during save failures.

## [1.4.0] - 2026-12-23

### Added

- Undo the latest expense deletion within ten seconds, preserving its original ID and recurrence details.

## [1.3.6] - 2026-12-23

### Fixed

- Keep unsaved changes visible with retry and export controls, and show entry success feedback after persistence succeeds.
- Keep demo expenses out of partial stored snapshots, preserve favorite categories during JSON import, and normalize category names consistently.
- Accumulate monetary totals in minor units, round decimal amounts consistently, preserve custom exchange-rate precision, and allow confirmed imports above 10 MiB.
- Allow direct selection and editing of search results.

### Changed

- Separate expense submission, sheet viewport logic, screen view builders, persisted field definitions, and styles while preserving existing data formats.
- Isolate ledger row swipes, cache visible screen models, and index and limit memo suggestions.
- Bundle and precache the existing fonts for offline use.
- Support tap-to-select chart categories and open their filtered ledger entries, localize search labels, and preview recurring entry totals and counts.
- Add repeatable browser smoke checks for phone layouts, offline rendering, backup restore, and save failure recovery.
- Apply compatible development dependency security fixes for Vite, cross-spawn, semver, and Terser.

## [1.3.5] - 2026-12-10

### Fixed

- Make ledger navigation, sorting, and entry actions keyboard accessible, and give expense form fields accessible labels.
- Improve ledger label legibility and enlarge the touch targets for search, close, and delete.
- Keep coin and receipt animations as short accents, and skip nonessential motion when the device requests reduced motion.

### Changed

- Simplify the JSON and CSV import and export layout in Settings.

## [1.3.4] - 2026-11-28

### Fixed

- Prevent stale tabs from overwriting newer ledger data, and show Retry instead of opening an editable demo when saved data cannot be read.
- Label expense amounts in RSD, the currency actually stored, even when the ledger displays another currency.
- Reject invalid import amounts and dates, broken CSV quotes, and duplicate category IDs without changing the ledger. Preserve carriage returns in CSV memos.
- Reject imports over 10 MiB and recurring schedules over 520 entries without applying a partial batch.
- Refuse to overwrite files in the Monefy converter, keep PWA checks away from existing preview builds, and warn that clearing site data erases the ledger.

### Changed

- Remove unused amount formatting, settings values, and the old category palette.

## [1.3.3] - 2026-11-16

### Fixed

- Dismiss entry autocomplete suggestions when tapping outside the field and suggestions, and show them again when typing resumes.

## [1.3.2] - 2026-11-05

### Added

- Show a subtle app-version hint in Settings, sourced from the package version so it stays current with releases.

## [1.3.1] - 2026-11-05

### Fixed

- Preserve saves through localStorage when IndexedDB fails, recover the latest fallback snapshot, and warn when neither backend can save.
- Prevent imported category IDs such as `__proto__` and `constructor` from crashing ledger, chart, or category-picker models.
- Validate add/edit submissions before changing entries so amounts, notes, dates, and recurrence settings remain consistent after reload.
- Display the correct RUB and CNY symbols throughout string and parts formatting.
- Validate stored display settings and safely fill partial number-format preferences.

### Changed

- Share pure expense filtering and totals, and reuse cached view models during animation-only updates without changing ledger/search behavior.
- Update compatible runtime and development dependencies, including Vite and Vitest security fixes. Production dependency audit is clean; six low/moderate PWA/Workbox build-tool findings remain pending a verified upstream fix.
- Expand regression coverage for storage failures, imports, submission round trips, formatting, settings, and cache invalidation.

## [1.3.0] - 2026-09-20

### Added

- Add weekly, monthly, and yearly recurring expenses with a finite date range, monthly defaults, and a ledger marker.

### Changed

- Rename the ungrouped ledger sort control to Amount.

## [1.2.0] - 2026-09-20

### Added

- Add a single `npm run fix` command for routine lint and formatting repairs.
- Document the branch-to-release deployment flow and mobile-only product constraints for contributors.

### Changed

- Simplify small utility, animation, CSS, lint, and PWA verification internals without changing user behavior.
- Refresh repository documentation to match the current architecture, persistence flow, tests, and release history.

## [1.1.2] - 2026-09-20

### Fixed

- Hide the submit action while editing an expense memo.

## [1.1.1] - 2026-09-20

### Added

- Keep add-sheet fields visible above the mobile keyboard.

## [1.1.0] - 2026-08-23

### Added

- Chart total-spend color progression.
- Chart edge period navigation.

## [1.0.0]

### Added

- Initial release.
