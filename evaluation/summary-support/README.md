# Summary support evaluation

Run `node evaluation/summary-support/standard.mjs` from the repository root. No network or model is required. Each synthetic summary and results passage is presented as two pages of a separate report, with tagged headings and paragraph text. The runner counts only numerical review items. This isolates statement recovery and comparison from PDF parsing. Browser trials are recorded separately.

## Broad challenge

A separate simulated evaluator authored [24 English pairs](cases.json) without the implementation or development cases. The file was frozen by SHA-256 before inspecting its contents. No human adjudication. Counts are descriptive and too small to estimate production accuracy.

| Reference label | Meaning | Pairs | Flagged by standard checks |
| --- | --- | ---: | ---: |
| conflict | The source directly contradicts the summary | 6 | 0 |
| unsupported | An inference or generalisation goes beyond the evidence | 6 | 0 |
| supported | The evidence supports the summary | 6 | 0 |
| ambiguous | The scope differs or is unclear, so avoid a correction | 6 | 0 |

The initial run preceded the sample-versus-population rule. The final run gave the same result. Some summaries rephrase the evidence, require multiple sentences, use different dates or denominations, or infer causality. An empty result gives no assurance. The existing 64 numerical cases still returned nine labelled contradictions and one ambiguous candidate, with no clean flags.

## Candidate comparison plan

Pending approval for the new model assets. No candidate inference has been run. For each fixed pair supply only the evidence first and the claim second. Record model revision, browser backend, token lengths and truncation, elapsed time and raw class outputs. Never supply the labels or rationales. Report top-class contradiction for DeBERTa NLI separately from lack of support for Horizon. A neutral result or missing support cannot establish a contradiction. Separate false alarms on supported claims from uncertain cases. Report any failure to run independently of classification. Keep this exercise separate from end-to-end testing because it supplies the relevant evidence directly. Do not select thresholds on these cases.

## Focused statistical examples

Another simulated evaluator wrote [12 short pairs](rates.json) after the first implementation. On first inspection the rules found zero of eight queries, with no clean flags. After that inspection we used this as development data. The revised rules queried 01, 07 and 10 and left all four clean cases alone. This is a regression result, not a held-out accuracy estimate. Explicit ownership of a total, date ranges and approximate percentages with a changed group had been missed. The remaining cases require broader paraphrase retrieval, reasoning across clauses or comparisons without explicit numbers.

## Browser trials

Baseline f5ad9a2, local production build in Chromium under /pdf-signal-check/. A two-page synthetic preparedness review paired a tagged executive summary with results. Source fingerprints matched across the before and after runs and the structural outcome stayed the same. The initial result had no findings and scored 94. A simulated editor manually found three issues and also asked about a differently scoped sample. A fresh editor used the revised report to identify three queries.

- 60% compared with 60 out of 200 households. The simple fraction is 30%. Weighting or different groups could explain the discrepancy.
- All 80 schools compared with 62 of 80 schools. The first handoff mistakenly suggested reviewing survey weights for this count. The revised advice asks for the group and period instead.
- An increase from 40% to 50% is ten percentage points or a relative rise of 25%. Check the starting rate and dates.

One of three compared with 33% and a correctly labelled point change stayed quiet. A rate for residents alongside a raw count for surveyed residents also stayed quiet. The comparison needs a shared population and does not infer a missing denominator. A separate version repeated 72% for surveyed residents and all residents. This triggered a fourth query about representativeness. It does not show that generalisation is wrong.

A simulated author reviewing the exported pages alone identified all four questions and wanted to know why comparisons appeared with AI off. The final handoff explains the scope of standard checks. Verified the review on desktop and a 390 by 844 browser viewport, downloaded and inspected both example fix lists, and matched the final three rendered pages to the inspected version. The build and all 631 tests passed. No human readers or actual publication decisions were measured.
