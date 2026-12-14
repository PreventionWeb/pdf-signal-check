# Checking a draft claim against a PDF

## What shipped locally

Check a claim searches the recovered text for a draft sentence, keywords or numbers. Up to 350 input characters are accepted. Search ranks 440-character excerpts by shared terms weighted toward rarer words, scans all recovered pages and displays at most four matches. The count includes passages sharing even one term. It uses English stop words and supports comma thousands grouping and decimal points. It does not interpret units, negation, decimal commas, or paraphrases. Inspect the PDF to check context, particularly across columns, excerpt boundaries and footnotes. Small raised numeric links can appear as superscripts when block positions are available.

Editors can select one or two passages, add a question and download a local text file for an author. After the follow-up editor pilot, typing preserves the previous result, selection and note. Submitting a different valid search or leaving the panel clears them. Save before switching tasks. There is no automatic delivery. A separate disclosure can show already computed, experimental AI pairs with the original sentences and page links. The typed query never runs through the model. Neither route changes profile acceptance, issue counts, scores or the fix list. No classifier, new model assets or remote service were added.

## Iterations with simulated reviewers

These are qualitative agent trials, not human usability or purchase-intent data. Both public reports were checked locally with standard checks at a repository-prefixed URL. The draft errors were deliberately introduced in the prompts, not attributed to the reports.

- [NHC Hurricane Milton](https://www.nhc.noaa.gov/data/tcr/AL142024_Milton.pdf), 72 pages, desktop. The initial reviewer could not locate support for attributing all 15 direct deaths to the US. A fresh reviewer using search found page 9 first, including the split of 12 US and three Mexico. The preview stayed on page 1 and extraction made a footnote look like another count. The first automatic jump stopped short as earlier page images loaded. Reserving page space from the rotated PDF dimensions fixed the jump. Verified page 9 highlighted at 1280 × 850 and the raised marker in the excerpt.
- [NHC Hurricane Helene](https://www.nhc.noaa.gov/data/tcr/AL092024_Helene.pdf), 107 pages, phone. The first reviewer found the distinction between total and direct deaths manually but missed the search inside Issues. After adding a mobile shortcut a fresh reviewer saved pages 17 and 18, but initially scrolled behind the results. Search now reveals the result count and first excerpt. At 390 × 844 the query about 250 direct deaths surfaced pages 1, 17, 18 and 19. Verified the page 18 highlight and downloaded the two selected excerpts. The report distinguishes at least 175 direct deaths from the wider total.
- A simulated designer correctly held off changing the figures but found the draft hard to distinguish from the source. The revised file labels editor input and supporting excerpts separately and lets the editor identify the draft location and ask a specific question. A fresh designer distinguished both figures and would wait for confirmation. The team still needs to assign source verification and final approval.

## Reproducible checks and limits

Run `node evaluation/summary-support/retrieval.mjs`. Each existing synthetic evidence text occupies one page in a single 36-page pool. The intended evidence came first for 24/24 general claims and 11/12 rate claims and within four for all 36. This small, familiar set with short, clean passages measures lookup only. It cannot estimate factual accuracy or performance on arbitrary reports.

The component test uses the first two saved Granite R2 vectors from the numerical confirmation set and the production similarity threshold. A separate temporary browser build replayed the selected pair against a two-page synthetic example. Verified the highlighted 48 and 84, second-page navigation and two excerpts in the text download. This exercises the display of recorded results, not fresh inference or end-to-end AI coverage on the hurricane reports.

Report SHA-256 values for repeat checks

- Milton `565196bca8a665250cab912c9d9b4529bfed620e211aa7b7b18a450ddccefa7b`
- Helene `1c26d49eb1c57032c2297c064038a6cb8363660ef044175eb0c72017f417c2cb`
