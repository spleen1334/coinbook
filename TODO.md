# Todo

## Add Google Drive sync

Add an optional Google Drive synchronization feature for Coinbook data.

### Initial scope notes

- Add Google sign-in and Drive authorization only after confirming the preferred Google API/auth approach.
- Store and sync the app snapshot data currently persisted locally, preserving the `coinbook_v1_state` shape and compatibility points.
- Prefer a user-owned Drive app data file or appDataFolder-style storage if it fits the PWA/auth constraints.
- Include clear sync states: signed out, syncing, synced, offline, conflict/error.
- Define conflict behavior before implementation, especially when local and Drive data both changed.
- Keep local IndexedDB persistence working as the offline source of truth.

### Open questions

- Should sync be automatic, manual, or both?
- Should Drive data replace local data on first sign-in, merge with local data, or ask the user?
- Should JSON export/import remain separate from Drive sync?

## Update currency exchange rates

Add an **Update rates** button under Settings → Conversion Rate to fetch current reference rates for EUR, USD, RUB, and CNY against RSD.

### Proposed implementation

- Use [Frankfurter v2](https://frankfurter.dev/), a free public reference-rate API that requires no API key. One request supplies all four currencies: `https://api.frankfurter.dev/v2/rates?base=RSD&quotes=EUR,USD,RUB,CNY`.
- On 2026-12-23, a cross-origin request returned HTTP 200, four dated currency records and `Access-Control-Allow-Origin: *`. The service provides blended daily reference rates, which can differ from official NBS rates and live market quotes. See the [methodology](https://frankfurter.dev/methodology/). The public service has no guaranteed availability.
- Fetch on button press only, with a timeout and a loading state. Inform the user that a successful refresh replaces all four rates, and display the provider and returned rate date(s).
- Validate the response before applying changes: exactly one row per requested currency, RSD base, valid dates, positive finite rates and finite reciprocals. If any value is missing or invalid, retain all existing rates.
- Store the returned values directly as foreign currency units per RSD, with `rates.RSD = 1`. Update the settings inputs with the reciprocal (RSD per currency unit) in the same state update, preserving precision. Reuse the existing persistence and backup flows.
- Keep manual editing available, preserve prior values on offline/network/API failure, and discard late results if rates were edited or a backup was restored during the request. Localize the button, progress, and success/error feedback in EN/SR/RU.
- No server, API key, new dependency, background polling, service-worker change, or storage schema change is required for this approach.

### Validation

- Test shuffled response rows, missing/duplicate currencies, invalid values or dates, incorrect base, HTTP errors, offline/timeout, and late responses.
- Verify successful update, reload, backup restoration, and currency display.
- Verify the settings controls and feedback at 390×844 and a narrower phone viewport.
