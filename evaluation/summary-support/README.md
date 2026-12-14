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

## Browser comparison, 14 December 2026

**Keep both candidates out of the automatic editorial checklist.** On the broad challenge, each flagged as many supported summaries as direct contradictions. Both also questioned the correct relative change from 40% to 50% in the focused set. The benchmark supplies the relevant evidence directly. It does not test automatic retrieval or prove how a model would perform on complete PDFs.

| Reference group | Pairs | Standard numerical checks | Horizon unsupported | DeBERTa contradiction | Both models flagged |
| --- | ---: | ---: | ---: | ---: | ---: |
| Direct conflict | 6 | 0 | 6 | 3 | 3 |
| Unsupported inference | 6 | 0 | 4 | 1 | 0 |
| Supported | 6 | 0 | 6 | 3 | 3 |
| Ambiguous scope | 6 | 0 | 6 | 4 | 4 |
| Focused statistical query | 8 | 3 | 5 | 4 | 3 |
| Focused clean example | 4 | 0 | 2 | 2 | 2 |

On the focused set, standard checks surfaced 01, 07 and 10. Horizon additionally surfaced 05, 08 and 11. DeBERTa additionally surfaced 02, 05 and 08. Both models flagged the clean examples 03 and 09. Combining flags with rules would therefore require editorial triage. None of the candidate outcomes change the product, its scores or its structural acceptance.

A fresh simulated editor read only the source and summary of the 15 jointly flagged pairs, in the order printed by the scorer, without model names, predictions or labels. They would query six, seek more context on four and dismiss five. For instance, 180 out of 240 and three quarters mean the same thing. This exploratory agreement check was added after the initial results and is not independent validation.

### Method and cost

The source passage went first, then the claim. No labels or rationales went into inference. We used the top class from the pinned configurations without threshold tuning. [Horizon](https://huggingface.co/Horizon-Labs/hallucination-guard-small) judges support from the supplied source. [DeBERTa](https://huggingface.co/cross-encoder/nli-deberta-v3-small) distinguishes contradiction, neutrality and entailment. Neutral did not trigger a flag. Lack of support is not proof of error. The two flag types should not be read as equivalent verdicts.

| Local first pass | Asset bytes | Setup | Median per pair | Total for 36 pairs | Max tokens |
| --- | ---: | ---: | ---: | ---: | ---: |
| Horizon Guard Small | 302,821,006 | 1.50 s | 99 ms | 3.66 s | 62 |
| DeBERTa v3 Small NLI | 181,162,028 | 1.41 s | 123 ms | 4.57 s | 59 |

Headless Chromium 153 on an ARM64 Mac, one WebAssembly thread, one pair at a time. Local setup includes tokenizer and graph loading, excluding internet transfer. Per-pair times include tokenization and inference. No input was truncated. This is a single device observation, not a mobile benchmark. The [manifest](browser/manifest.json) records the verified model, tokenizer and configuration files. Runtime files came from installed dependencies. The tokenizer package was 0.2.0 and ONNX Runtime Web was 1.31.0-dev.20260914-8d85527a0.

Because the false-alarm counts were surprising, we inspected token boundaries and added six simple controls after the first pass. Both models classified all six as expected. Each repeated its original 36 raw score vectors exactly. The controls are excluded from the table.

### Reproduce

Run `node evaluation/summary-support/browser/score.mjs` to verify the [recorded outputs](browser/results/) and recompute the model counts offline. Run the standard script above for the rule counts. These checks do not download anything.

For fresh inference, use explicitly approved local copies of the manifest assets. Inside an asset directory, use subdirectories named `guard` and `nli` with the files directly inside each, dropping the upstream `onnx/` prefix. With the project dependencies installed, run the staging script below. It checks hashes and prints the path of a temporary directory containing the runtime, copies of the model files and just the synthetic inputs. Serve only that directory on loopback.

```sh
dir=$(node evaluation/summary-support/browser/stage.mjs /path/to/assets)
python3 -m http.server 43134 --bind 127.0.0.1 --directory "$dir"
```

Open `http://127.0.0.1:43134/?1#nli` and `http://127.0.0.1:43134/?2#guard` in sequence. Save each result locally. Use `--controls` after the asset path on the repeat run to append the six sanity checks. Stop the server and remove the temporary directory when finished. No model files belong in the repository.

## Focused statistical examples

Another simulated evaluator wrote [12 short pairs](rates.json) after the first implementation. On first inspection the rules found zero of eight queries, with no clean flags. After that inspection we used this as development data. The revised rules queried 01, 07 and 10 and left all four clean cases alone. This is a regression result, not a held-out accuracy estimate. Explicit ownership of a total, date ranges and approximate percentages with a changed group had been missed. The remaining cases require broader paraphrase retrieval, reasoning across clauses or comparisons without explicit numbers.

## Browser trials

Baseline f5ad9a2, local production build in Chromium under /pdf-signal-check/. A two-page synthetic preparedness review paired a tagged executive summary with results. Source fingerprints matched across the before and after runs and the structural outcome stayed the same. The initial result had no findings and scored 94. A simulated editor manually found three issues and also asked about a differently scoped sample. A fresh editor used the revised report to identify three queries.

- 60% compared with 60 out of 200 households. The simple fraction is 30%. Weighting or different groups could explain the discrepancy.
- All 80 schools compared with 62 of 80 schools. The first handoff mistakenly suggested reviewing survey weights for this count. The revised advice asks for the group and period instead.
- An increase from 40% to 50% is ten percentage points or a relative rise of 25%. Check the starting rate and dates.

One of three compared with 33% and a correctly labelled point change stayed quiet. A rate for residents alongside a raw count for surveyed residents also stayed quiet. The comparison needs a shared population and does not infer a missing denominator. A separate version repeated 72% for surveyed residents and all residents. This triggered a fourth query about representativeness. It does not show that generalisation is wrong.

A simulated author reviewing the exported pages alone identified all four questions and wanted to know why comparisons appeared with AI off. The final handoff explains the scope of standard checks. Verified the review on desktop and a 390 by 844 browser viewport, downloaded and inspected both example fix lists, and matched the final three rendered pages to the inspected version. The build and all 631 tests passed. No human readers or actual publication decisions were measured.
