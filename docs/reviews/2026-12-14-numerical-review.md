# Checking numbers before publication

The editorial task is to find statements worth querying, locate both sources and ask for verification without deciding which figure is right. Baseline 7d69776. Four separate simulated participants used the local production build in Chromium under /pdf-signal-check/ or read the rendered PDF. No model downloads or AI inference were needed.

## Controlled comparison

A two-page synthetic assessment, Harbor, repeated the same multi-hazard title. Delta used the same six pairs under tagged Executive summary and Results headings without final punctuation. We used the local calibration generator with the statements reproduced in [the regression tests](../../test/editorial-numbers.test.js). The two versions were development examples used to diagnose and retest the rules. They do not measure real-world precision.

| Evidence | Original Harbor | Revised standard checks |
| --- | --- | --- |
| Flood losses down 20% versus up 20% | Missed | Verify direction and baseline |
| Floods affected 12,400 people versus 14,200 people were affected by floods | Missed | Compare population counts |
| Same recovery programme reached 68 versus 86 schools | Missed | Compare school counts |
| Drought figures for different years, displaced households in different locations, equivalent hospital closure trends | Quiet | Quiet |

The baseline editor found all three manually despite a 94 overall score and no automatic issues. A second editor queried the same three using the paired quotations. The first implementation missed all three in Delta because headings were joined to the first statement and dissimilar headings blocked comparison. Separating a complete tagged prefix already retained in context and distinguishing generic section labels from qualifiers restored all three. Both PDFs retained their original structural acceptance. The existing numerical advisory can affect the consistency score.

The first author reviewing the revised handoff could identify both sources but wanted clearer trend instructions. The final coordinator, shown only the two rendered pages, withheld approval pending verification, requested a baseline and dates, and kept optional suggestions separate. The handoff gives the two statements equal space and no longer shows a crop of just the first one.

Verified page highlights on desktop and at 390 × 844 with a mouse, including navigation to the second statement without covering adjacent text. Inspected both rendered pages of the final Delta export. A corrected control with distinct zone numbers produced no comparison tasks. All 606 tests and the build passed.

## Limits

- Standard checks use 20–320 character statements across different pages, up to six pairs and the existing visit and scope budgets. New patterns recognise a small English vocabulary, including percentage changes expressed with “by” and selected disaster impacts in the passive voice. They do not read charts, calculate the correct answer or handle general paraphrases. Section labels, ambiguity and extraction quality can still cause misses and false alarms.
- For a single quantity, the rule retains unrelated numerals such as zone identifiers. The repeated saved title and several generic English section headings are ignored for matching only. Evidence retains the original statement, location and captured context. The AI workload keeps its prior 40-character minimum. The historical identical-wording evaluator remains a baseline.
- Compared old and new standard selectors directly on the existing [40 synthetic pairs](../../evaluation/numerical-consistency/challenge.json) and [24 confirmation pairs](../../evaluation/numerical-consistency/confirmation/challenge.json). Both selected the same nine labelled contradictions and one ambiguous example, h20. The same wording can describe different inspections. No clean examples were flagged. These fixtures show no broader gain. Further testing should use independent publications with editorial ground truth, including changed denominators, different baseline dates and heavily paraphrased claims.
