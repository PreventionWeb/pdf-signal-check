# Placing Bekko a8m's cut-offs

30 December 2026. Bekko's scores run far lower than Granite's, so Granite's cut-offs could not be reused. These values are provisional: they were placed on a small set of public reports and assistant-written examples that no person has reviewed.

| Comparison | Flag below | Call related from |
| --- | ---: | ---: |
| Titles, captions, contents entries | 0.37 | 0.58 |
| Headings and their text | 0.13, replaced the same day | 0.53 |
| Saved description and keywords | 0.20 | 0.38 |
| Sentences with numbers | | 0.86 |

## What changed for readers

**Granite's cut-offs never flagged anything in this set**, even "wedding photography" as a keyword on a hurricane report. Bekko's do:

| Check | Granite R2 | Bekko a8m |
| --- | ---: | ---: |
| Unrelated titles flagged (fresh set) | 0 of 66 | 66 of 66 |
| Same-meaning titles wrongly flagged (fresh set) | 0 of 18 | 0 of 18 |
| Unrelated keywords flagged (fresh set) | 0 of 31 | 26 of 31 |
| Correct keywords wrongly flagged (all sets) | 0 of 95 | 0 of 95 |
| Swapped headings noticed | 0 of 423 | 29 of 423 |
| Correct headings wrongly flagged | 0 of 159 | 0 of 159 |
| Wrong section text called related (held-out) | 24% | 7% |

- **Headings were weak under this rule.** About 7% of swapped headings were noticed. A [different question](../heading-placement/README.md) replaced it before release; the heading rows here describe the earlier rule.
- **Descriptions are cautious.** Only 3 of 21 descriptions borrowed from another report were flagged in the held-out half; 2 were called related.
- **Numbers are no better.** In the one real report with candidates, Granite raised five pairs and Bekko three. Each compared different measures, such as saline against total water, rather than a real conflict. This check stays experimental.

## How the values were chosen

Rules were written before any Bekko score was seen, and applied to a development half of the data:

- **Flag below:** at most 2% of correct pairs may fall under it.
- **Call related from:** no more wrong pairs than Granite accepts, and never over 2%.
- **Numbers:** as many real sentence pairs reach it as reach Granite's 0.95.

The first round exposed faults, so these changes were made **after** seeing the held-out half:

1. Right and wrong titles barely overlap, which put the lower cut-off above the upper one. The lower one now also stays within the lowest 90% of wrong pairs.
2. Descriptions and keywords got their own cut-offs. A wrong heading still shares its report's vocabulary; a wrong keyword usually does not.
3. No development report had number pairs above Granite's cut-off, so all reports were used. The 40 pairs that matter come from one report.

A fresh set of titles and keywords was then written and scored. The rule gave 0.28 for keywords, which wrongly flagged 4 of 73 correct ones outside the development half. It was lowered by hand to 0.20. The keyword rows above therefore include data that informed that last choice; the fresh title rows do not.

## Limits

Climate, water, waste and disaster reports only. Six reports are translations of one EU strategy. Unrelated examples are mostly easy; near-miss titles ("flood" for "drought") are rarer and harder. English, French, Spanish, German, Russian, Arabic and Chinese appear in the title or keyword sets; the other supported languages were not tested.

## Reproduce

Uses the [trial corpus](../embedding-trial/README.md). If EUR-Lex returns an empty file, the same PDFs come from `https://publications.europa.eu/resource/celex/52021DC0082` with `Accept: application/pdf` and an `Accept-Language` such as `eng`. Report text stays outside the repository.

```sh
node evaluation/bekko-thresholds/prepare.mjs CORPUS CORPUS/calibration.json
TRIAL_INPUT=CORPUS/calibration.json SPIKE_OUT=CORPUS/cutoffs node evaluation/inference-backends/run.mjs '^cutoffs'
APP=1 node evaluation/bekko-thresholds/score.mjs CORPUS/calibration.json CORPUS/cutoffs.granite.json CORPUS/cutoffs.bekko-a8m.json evaluation/bekko-thresholds/results.json
```
