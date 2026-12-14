# Editorial evaluation · 14 December 2026

**Keep standard checks available without a model download.** Show editors the original passages and page numbers so they can ask the author which claim is supported. A high PDF score cannot establish factual accuracy. Optional AI may suggest comparisons, but it does not determine structural acceptance.

## Numerical checks

| Exercise | Result | Interpretation |
| --- | --- | --- |
| [Harbor and Delta](../../test/editorial-numbers.test.js) | Revised checks found all three planted conflicts in each version and left the three controls quiet. | Development examples covered opposite trends, active and passive wording, and changed counts. |
| [40 synthetic pairs](../../evaluation/numerical-consistency/challenge.json) and [24 confirmation pairs](../../evaluation/numerical-consistency/confirmation/challenge.json) | Earlier and revised selectors both flagged nine labelled contradictions, one ambiguous case and no clean pairs. | The development gains did not extend to this set. |
| [Editorial proofs](../../evaluation/editorial-blind/README.md) | On first review of the reserve set, prompts targeted five of six errors and one of six valid comparisons. After tuning, the counts were six and zero. | Only the first result used unseen reserve examples. |

English wording, extracted headings, units and population scope affect matching. The rules can miss paraphrases or compare unrelated figures. Keep the original context visible and check dates and denominators before requesting a correction.

## Optional AI

- On the [24-pair Granite replay](../../evaluation/numerical-consistency/confirmation/final-reviewed-granite-r2.json), identical wording surfaced three of eight labelled contradictions. Granite added four, plus one clean and three ambiguous pairs. Keep these experimental suggestions in technical evidence.
- In seven paired local PDF trials, adding AI left all Fix and Check tasks unchanged. Granite returned uncertain results for all 15 heading and four caption comparisons in the first five files. CLIP missed both swapped descriptions in a five-photo test. Editors still need to compare images with their descriptions and inspect chart values directly.
- In the [summary comparison benchmark](../../evaluation/summary-support/README.md), Horizon and DeBERTa each flagged as many supported summaries as direct contradictions. Neither qualified for the automatic checklist.

## Evidence and handoff

The [Milton](https://www.nhc.noaa.gov/data/tcr/AL142024_Milton.pdf) and [Helene](https://www.nhc.noaa.gov/data/tcr/AL092024_Helene.pdf) trials used deliberately altered draft claims. Direct links to the source pages helped reviewers distinguish geographic scope and direct deaths from totals. The errors were in the drafts.

In the [simulated handoff and revision exercise](../../evaluation/editorial-blind/README.md), a designer recovered one approved edit, three author holds and two unchanged lines. The returning editor restored all six decisions. Preserve the quoted text, page references and approval status together. Repeated wording alone cannot verify a correction.

## Coverage and limits

Guided review found 31 starting points across seven of nine reports in the initial local sample. For 19 of 23 numerical suggestions, a top-three excerpt repeated a number. This measures retrieval only.

A 1,129-page tagged report subsequently opened through its last page. A synthetic 1,200-page file completed and a 1,201-page file stopped before inspection. [Complexity limits](../PROFILE.md) can stop smaller files. Splitting a report loses cross-chapter comparisons.

These exercises used simulated reviewers and browser automation. They did not measure human accuracy, time savings, satisfaction or willingness to pay. Physical touch and screen-reader use remain untested in these trials.
