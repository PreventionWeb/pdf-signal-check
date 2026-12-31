# Changelog

Updates to PDF Signal Check, newest first. Entries use dates rather than release versions and describe changes merged to `main`. The initial entry groups the work delivered with the first preview.

## 2026-12-31

- Added a ninth sample report, Wrong summary, swapped headings, so people can try the AI description, keyword and swapped-heading checks directly from the home page.
- Made the AI keyword, saved description and swapped-heading cards easier to read: plain-language wording, swapped headings paired together in page order, saved properties kept off page highlights and model details tucked into How to check this.

## 2026-12-30

- AI text checks now use a different on-device model, Bekko a8m. In our tests they ran 4 to 6 times faster on the same computer and matched text far better across the UN languages. The download is larger: 164 MB instead of 123 MB.
- The app asks for download permission again, because earlier permission covered the previous model.
- AI text checks now flag unrelated keywords and titles that the previous model let through. Every flag needs a human look.
- The heading check now asks whether a heading would fit a nearby section better, and names that section. It notices far more swapped headings than before, though it still misses many, especially in very long reports.

## 2026-12-15

- Removed the preview access PIN gate so the app opens directly for soft launch, including forwarded `story.html` links.
- Fixed first-visit keyboard focus after closing the AI and privacy notice when opening a forwarded story or About link.
- Updated React, Transformers.js and build tools with routine security and reliability fixes.

## 2026-12-14

- Standard checks now flag more potential conflicts in counts, percentages and trends. Compare the original passages to check dates, populations and units before requesting a correction.
- Editors can review suggested summary claims or search for a claim, save questions for the author, and send a designer one handoff with approved changes and items on hold. Reopen saved decisions to check a revised PDF.
- Raised the page limit from 500 to 1,200 per PDF. If a file exceeds a processing limit, the app explains how to check smaller sections and which comparisons may be lost.
- Results show whether optional AI ran and what still needs human review. A high PDF score cannot verify facts.
- Improved keyboard navigation on mobile, made highlighted passages easier to find and fixed flicker in the speed test download bar.
- Refined the introductory video's pacing, cut-paper illustrations and audio mix.

## 2026-12-01

Missing publishing details now appear under Make it travel further and are excluded from fix and check totals in the review, batch summary and concise PDF.

Corrected the sample catalog description to cover all eight versions of the fictional annual report.

New analyses record the application version shown in the footer. JSON reports and PDF Creator metadata carry that version when exported.

## 2026-11-17

The concise PDF fix list now includes the affected page and the recovered tag and drawing sequences for supported reading-order concerns. It preserves manual-review uncertainty, identifies unavailable or omitted comparison evidence, and keeps sequence review text-only because a single crop cannot show the order.

## 2026-10-23

- Separated saved Settings from per-PDF configuration, added optional reuse and device recalibration, and simplified the device-test result to observed timings. Turning AI off from Settings removes saved permission while keeping device tests and report evidence; failed browser storage is identified as session-only.

- Moved PDF issue markers into a dedicated gutter, separated nearby pins and connected them to their original page locations. Dense groups open a selectable issue list; selected markers and outlines stay above other annotations.

- Adapted the [GOV.UK Design System task-list principles](https://design-system.service.gov.uk/components/task-list/) for clearer task names, supporting hints, explicit statuses and quiet separators across review, settings, batch progress and device-test results. Mangrove remains the app’s design system. Completion indicators describe processing steps, not document correctness; unresolved findings remain separate from completed checks. Tightened the configuration dialog’s heading spacing. Fixed desktop review panes so their scrollable height fits the visible space below the header, allowing the middle column to scroll independently of the PDF.

- Simplified first-use AI setup to Granite R2, with explicit download permission, separate image-model consent and a skippable text speed test. Eligible AI checks now follow standard analysis automatically; AI can be skipped for an intake without changing future defaults. Earlier settings require fresh consent and historical reports retain their model provenance.

- Improved numerical comparisons to distinguish units, scales, dates, locations and other recovered context. Fixed grouped decimal parsing, percentage-point comparisons, rounding false alarms and comparisons involving several quantities.
- Bounded numerical comparison work and recorded when a limit leaves comparisons unfinished, without failing the PDF analysis.
- Kept AI-retrieved numerical candidates in experimental technical evidence, outside fix/check tasks, headline counts and scores. Setup explains this before download consent. Original statements and context remain available in Technical details and the full PDF report.
- Added reproducible evaluations using both shipped text models and 64 assistant-authored synthetic cases. The results show useful additional retrieval alongside unsupported flags; they do not establish real-report accuracy. See the [evaluation record](docs/experiments/NUMERICAL-CONSISTENCY.md).
- Improved saved-description and keyword comparisons in large reports by retaining relevant passages before document sampling, within the existing evidence and inference limits.
- Corrected numerical scoring so an empty AI result cannot earn positive consistency credit. Made text and image similarity claims more cautious, preserved source context in review and exports, and asked readers to compare scope or image use before making corrections.
- Added this dated changelog, linked from the app footer and README.

History: [#10](https://github.com/PreventionWeb/pdf-signal-check/pull/10), [#11](https://github.com/PreventionWeb/pdf-signal-check/pull/11), [#12](https://github.com/PreventionWeb/pdf-signal-check/pull/12), [#14](https://github.com/PreventionWeb/pdf-signal-check/pull/14), [#15](https://github.com/PreventionWeb/pdf-signal-check/pull/15).

## 2026-10-22

- Reworked results into an inbox with an in-place PDF viewer, highlighted evidence, word-level comparisons and source-edit guidance.
- Added consistency checks for titles, dates, draft labels, placeholders, declared language, contents entries, repeated quantities and heading tagging.
- Expanded graphic review, including rule-based decoration checks and optional local image classification and English photo-description comparisons, with separate model consent.
- Added one progress screen covering PDF analysis and optional AI steps, with progress, skipped-step explanations and cancellation.
- Changed single-PDF checks to show standard results first, then offer optional AI comparisons based on evidence recovered from that PDF. Saved settings do not automatically start AI for the next single PDF.
- Tightened caption ownership, preserved nearby context for numerical comparisons, and prevented comparisons across some distinct hazards, times and heading scopes.
- Replaced semantic guesses about blank crops with a pixel-content check. Improved image-only retry, cancellation and source ownership, and clarified insufficient comparison pools.
- Added clearer receipts for actual model execution, consumed text and token truncation. Clearing all text checks also disables accompanying text comparisons.
- Fixed graphics-heavy analysis failures, stale highlights, reading-order display recovery and numeric subset comparisons.

History: [#5](https://github.com/PreventionWeb/pdf-signal-check/pull/5), [#7](https://github.com/PreventionWeb/pdf-signal-check/pull/7), [#9](https://github.com/PreventionWeb/pdf-signal-check/pull/9).

## 2026-10-20

- Updated the pinned Mangrove components and PreventionWeb theme.
- Improved About-page typography, upload spacing and transitions using the design system's content and motion patterns.
- Let preview access persist across tabs for up to 30 days, with an explanation at the preview gate and improved focus after unlocking.

History: [#4](https://github.com/PreventionWeb/pdf-signal-check/pull/4).

## 2026-10-12

- Updated the pinned Mangrove components and PreventionWeb theme.
- Adopted shared progress bars for analysis, AI comparisons, device speed tests and batch processing; simplified loading announcements.

History: [#3](https://github.com/PreventionWeb/pdf-signal-check/pull/3).

## 2026-10-08

- Delivered the initial browser-local preview with checks for saved document information, text structure, reading-order clues, image descriptions, links, attachments and hidden instructions aimed at AI.
- Added guided single-PDF and foreground batch workflows, sample PDFs, evidence inspection and source-document repair guidance.
- Added optional English and multilingual text comparisons, explicit model-download consent and a separate device speed test.
- Added downloadable tagged PDF fix lists and full reports, JSON records and a summary image, captured from a fixed report/source snapshot.
- Added the UNDRR/PreventionWeb presentation, About page, narrated explainer and AI/privacy information. Activated GitHub Pages hosting.
- Published the project under the Apache License 2.0, with dependency and asset notices.

History: [initial implementation](https://github.com/PreventionWeb/pdf-signal-check/commit/b5a943d), [#2](https://github.com/PreventionWeb/pdf-signal-check/pull/2).
