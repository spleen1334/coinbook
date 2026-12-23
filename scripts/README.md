# Scripts

## Verify PWA build artifacts

```sh
npm run verify:pwa
```

Builds the app for both the root path (`/`) and the GitHub Pages base path (`/coinbook/`), then checks each build output for: manifest and service worker presence, all three icon files actually on disk (and referenced correctly from the manifest), exactly one `<link rel="manifest">` tag and locally bundled, service-worker-precached fonts, and every local asset reference in `index.html` correctly rooted under the configured base path. Exits non-zero if any check fails.

The checker uses a temporary directory and leaves any existing `dist/` build untouched.

## Verify mobile browser flows

```sh
PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install --only-shell chromium
npm run verify:mobile
```

Uses an isolated temporary production build and fresh Chromium browser contexts to check the 390×844 and 320×640 phone viewports, the centered desktop shell, expense editing and search, chart filtering, swipe-to-delete, recurrence preview, simulated viewport shrink, backup restore, offline reload, and save failure recovery. The test does not access existing browser ledger data.

## Convert Monefy CSV to Coinbook CSV

```sh
node scripts/convert-monefy-to-coinbook.mjs [--dry-run] [--include-account] [--no-aliases] [input.csv] [output.csv]
```

Defaults:

- Input: `samples/private/monefy/Monefy.Data.13-07-2026.csv`
- Output: `samples/private/generated/coinbook-import.csv`

The script converts negative RSD Monefy rows to Coinbook import columns `date,category,amount,note`, using positive RSD base amounts without currency conversion. It skips `Štednja`/`Stednja` account rows, skips positive/zero and non-RSD rows, and creates the output directory when writing.

Choose a new output filename. The converter refuses to overwrite an existing file, including the source export.
