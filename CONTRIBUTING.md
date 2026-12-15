# Contributing to PDF Signal Check

Thanks for helping improve PDF Signal Check. Keep changes focused, privacy-preserving, and straightforward to review.

## Setup and local commands

Requires Node.js 24 or later.

```sh
npm ci --ignore-scripts
npm run dev
```

Common checks:

```sh
npm test
npm run build
npm run preview
```

- Always install or update packages with `--ignore-scripts` and keep versions pinned in `package.json`.
- Sample and calibration PDFs are committed; regenerate them with `npm run samples` or `npm run calibration` only when their generators change.

## Product and architecture rules

- **Browser-local privacy:** PDF bytes, extracted text, model inputs, and results stay on the device. Do not add backends, API keys, uploads, or telemetry carrying PDF data. Optional AI models download only after explicit user consent.
- **Module boundaries:** Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing ownership across `src/engine`, `src/runtime`, `src/batch`, `src/review`, `src/evidence`, `src/export`, and `src/calibration`.
- **Presentation and copy:** Follow [docs/UX-ARCHITECTURE.md](docs/UX-ARCHITECTURE.md) for plain-language guidance and [docs/MANGROVE.md](docs/MANGROVE.md) for the pinned PreventionWeb Mangrove theme and integrity hash.
- **Claims and limits:** Consult [docs/PROFILE.md](docs/PROFILE.md) and [docs/EVALUATION.md](docs/EVALUATION.md) before changing check outcomes or product claims.

## Pull requests, commits, and changelog

- Branch from `main` and open a pull request targeting `main`. Pull requests run `npm ci --ignore-scripts`, `npm test`, and `npm run build`; merges to `main` deploy to GitHub Pages.
- Make focused, reviewable commits using Conventional Commits titles (for example `feat:`, `fix:`, `docs:`, `chore:`). Do not add `Co-authored-by` trailers.
- Update [CHANGELOG.md](CHANGELOG.md) under a dated `## YYYY-MM-DD` heading for user-visible changes. Because the app footer links to it, write entries in plain language for people using the tool.
- When updating dependencies or bundled third-party assets, run `npm audit` and check [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Verification

- Run `npm test` and `npm run build` before opening or updating a pull request.
- Add tests for meaningful behavior contracts and risks rather than assertions that mirror labels or implementation details.
- Verify UI changes in a real browser, including mobile width (`390px`) and a repository-prefixed path (`/pdf-signal-check/`) when relevant.
- For PDF export changes, download, render, and visually inspect affected pages; extracted text alone does not prove layout or crop correctness.
- Record material limitations honestly in your pull request description.
