# Finding headings in the wrong place

30 December 2026. The app used to flag a heading only when it scored very low against its own text. That rarely happens, because sections of one report share vocabulary. It now asks whether a heading and a nearby one would fit better if exchanged.

**On 15 unseen reports it noticed 511 of 1,284 simulated swaps, against 73 before. It wrongly flagged 2 of 421 correct headings.**

| Unseen reports | Correct headings flagged | Swaps noticed |
| --- | ---: | ---: |
| Earlier rule, 20 sections spread through the report | 4 of 182 | 73 of 1,284 |
| **Exchange rule at 0.30 (used)** | **2 of 421** | **511 of 1,284** |
| Exchange rule at 0.25 | 6 of 421 | 612 of 1,284 |

The swap totals cover sections that at least one of the rules compares. Both rules are scored without the title pages and labels the new rule skips, which favours the earlier one. In reports with more than 60 sections, swaps elsewhere are not seen at all.

## How it was decided

1. A separate study of about 45 public reports compared roughly 565 combinations of text and rule. The rule caused most of the misses; the text sent to the model mattered little, except where small capitals extract as "C ONCLUSIONS". Prefixes, the document title and longer passages did not help enough to justify them.
2. Two cut-offs were left, 0.25 and 0.30. The rule fixed in advance was to use 0.25 unless it flagged more than about 1% of correct headings.
3. Twenty new reports favoured 0.25. Running every earlier report through the app's own path then showed 12 false flags, 10 of them on title pages, contents pages or a section's own subsection. Those cases are now excluded by structure.
4. The rule was frozen and scored once on 16 further reports, one of which had no usable headings. At 0.25 it flagged 1.4%, over the limit, so 0.30 is used.

On the reports already seen, the final rule flagged 1 of 883 correct headings. That figure is flattering, because the exclusions were designed on them.

## Limits

- **All faults are simulated**, as swaps between sections one to three places apart. We do not know how often real PDFs have them.
- **Hurricane reports are harder.** At 0.30 the unseen ones gave 8 of 63 swaps noticed, against 12 before; the 20 earlier reports gave 21 of 54 against 6.
- **It cannot reliably see** a heading left over from another report, or unrelated text beneath a heading.
- **Appendix tables tagged as headings** cause some of the remaining false flags.
- Most reports are from US or EU institutions. The unseen set has only 18 headings outside English, all French or Spanish; the earlier reports had 134, in French, Spanish, German, Polish and Greek.

## Reproduce

Report text stays outside the repository.

```sh
node evaluation/heading-placement/prepare.mjs WORK/all.json REPORT.pdf ...
TRIAL_INPUT=WORK/all.json SPIKE_OUT=WORK/v node evaluation/inference-backends/run.mjs '^cutoffs/bekko'
node evaluation/heading-placement/score.mjs WORK/all.json WORK/v.bekko-a8m.json
```

Per-report counts are in `results-unseen.json` and `results-seen.json`. Report names there come from the public sources: NOAA National Hurricane Center, IRS, NIST, the Institute of Education Sciences, HHS, USDA, Medicare and the EU Publications Office.
