# Preview access (removed)

> **Status (15 December 2026):** The client-side preview PIN gate was removed for soft launch. `src/main.jsx` now mounts the lazy application directly without a PIN dialog, and `story.html` forwards directly to `#about-video`. Any previously stored `mg-preview-access:*` unlock record in browser storage is unused and harmless.

## Historical record

Before soft launch, the bootstrap used the published [Mangrove PreviewAccess pattern](https://mangrove.undrr.org/ai-components/components-preview-access.json), with default PIN **5498**. Its `mg-preview-access__*` classes came from the pinned institutional theme. React owned a native modal dialog rather than invoking the package's body-mutating vanilla initializer. No external startup JavaScript was added.

`src/main.jsx` rendered `PreviewGate` before the lazy application. Until a correct PIN was submitted, App did not mount: no sample manifest, PDF processing, calibration or model downloads started. The existing `story.html` forwarding entry led to the same gated application and retained its requested scene.

Unlock followed Mangrove 2.2’s opt-in `persist="local"` mode with a 30-day max age (`PREVIEW_MAX_AGE_DAYS`). It stored `{ pin, at }` in `localStorage` under `mg-preview-access:pdf-signal-check-v1:<base-path>`: `pin` was Mangrove’s 32-bit FNV-1a fingerprint of the PIN, not the PIN, and `at` was the unlock time. If local storage was denied, unlock fell back to `unlocked` in `sessionStorage`. Neither record contained document data.

This was Mangrove's preview notice, not authentication or protection for confidential content. `src/app/PreviewGate.jsx`, `src/app/preview-access.js`, `src/app/preview-gate.css` and `test/preview-access.test.js` were removed when lifting the gate.
