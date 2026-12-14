# Does AI earn its place in editorial review?

## Product decision

Lead with the evidence an editor can verify. Keep standard checks easy to start. Treat optional AI as a way to find comparisons worth a person's time. The evidence here is insufficient to recommend requiring the model download or replacing editorial sign-off.

Five simulated roles informed this decision. These are hypotheses about adoption, not measured customer satisfaction, retention or willingness to pay. No fresh model downloads or AI inference were performed in this round. The live document checks and the blinded numerical exercise answer different questions.

## What the standard workflow caught

Local production build at 890bbd3, Chromium via isolated agent-browser sessions under /pdf-signal-check/. The returning editor saw updated setup copy. The coordinator downloaded the JSON and PDF fix lists. A and D were byte-identical to the Well prepared and Partly prepared samples. The other drafts used temporary copies of the same generator, varying only the fields listed. All content is synthetic. The test assumes the chart, cover and body are authoritative.

| Draft | Controlled difference | Standard result | What decided the case |
| --- | --- | --- | --- |
| A | Accurate control | 95, one check | All three chart values and ranking match. No revision for this issue. |
| B | Mortgage subject, mortgage lending and household debt keywords, “Residential mortgage rates” over water observations | 95, one check | The chart matched. The heading and saved properties needed manual inspection. |
| C | North and South exchanged in the saved description, wrong highest station | 95, one check | The chart shows North 2.8 m, Central 3.1 m and South 3.4 m. The reviewer found the reversal. |
| D | Missing description, 2024 saved title, wrong authors and reordered steps | 80, one fix and three checks | All four problems surfaced. The author still needs to confirm the authoritative values. |
| E | Description of a commuter train, saved subject incorrectly naming North as highest | 95, one check | The chart comparison exposed the train. The incorrect conclusion required opening properties. |

A, B, C and E all prompted the same image review. That is a useful opportunity for comparison, not detection of a wrong value. The score awarded full credit for descriptions even on C and E. A high score is a poor criterion for release or for prioritising these four files.

## Participant observations

- **Skeptical editor.** Chose standard checks on B. Found the unrelated heading after changing the viewer mode. Wanted an example, a total download size, reuse information and a waiting-time estimate before considering AI on Wi-Fi. The optional checks were preselected.
- **Designer.** Read just the first rendered fix-list pages in order C, E, B, A without a defect key. Requested the correct two chart changes and no changes to A or B from this evidence. The designer could not distinguish the substantive difference between B and A. Small chart labels and repeated optional advice compete for space. The first-page restriction did not test the whole report.
- **Manager.** Standard batch checks completed on all five. Would use this for intake, return D first and require manual review. Found the remaining errors by opening reports. Wanted reliable comparisons against data before changing the download budget. The participant reported losing their place on returning to the queue. That remains a follow-up.
- **Returning editor.** Reviewed C then A at 125% zoom. Accepted the corrected description despite unchanged headline and score. Would use the comparison again, but had to remember the earlier discrepancy. This suggests testing a local before-and-after view. No review checkbox was introduced.
- **Subject specialist.** Reviewed numerical statements as text only, blinded to method and reference labels. See below.

The editor and manager both saw a clipped Continue button at short desktop height. The coordinator measured its bottom at 598 px in a 577 px viewport. Selecting D's order finding also left page 1 in view. A radio reference sometimes failed to change modes while the visible label worked. The latter is an automation limitation pending reproduction with ordinary input.

## What AI added in the blinded exercise

We reused the [24-case confirmation set](../../evaluation/numerical-consistency/confirmation/challenge.json) and [Granite observations](../../evaluation/numerical-consistency/confirmation/final-reviewed-granite-r2.json). The current runner's file hash differs because two progress messages changed. A temporary copy using the archived runner, the original sealed inputs and stored embeddings reproduced all 24 recorded rows exactly. The reviewed facts and scope files matched the current engine. This was an offline replay of existing development evidence. No model was run again.

The specialist saw the 11 flagged pairs in order c17, c03, c08, c01, c18, c11, c23, c16, c09, c02, c19 without identifiers or labels. Each pair belonged to a different synthetic document. Only flagged pairs were shown, so misses come from the frozen labels.

| Source | Reference contradictions | Clean flags | Ambiguous flags | Specialist would query / seek context / dismiss |
| --- | ---: | ---: | ---: | ---: |
| Standard identical wording | 3 | 0 | 0 | 3 / 0 / 0 |
| Extra Granite candidates | 4 | 1 | 3 | 3 / 2 / 3 |

Together they surfaced seven of eight labelled contradictions. The specialist questioned one reference label because hospitals with solar installations can differ from hospitals served by them. Two of the strongest perceived findings came from standard checks. Keep the extra pairs in technical evidence. To make comparison easier, show dates, population and denominators alongside both values. Neither method identifies the correct value.

A separate [older text screening run](../../evaluation/granite-r2-observed.json) had six held-out mismatches. The one flagged mismatch came from rules. Four model outcomes were uncertain and one was related despite a different entity. That small result does not measure current accuracy on publications.

## Remaining live comparison

Running the current workload preparation on the exported records produced three heading comparisons per file and one description-to-caption text comparison on A, B, C and E. All five had zero eligible image-model comparisons. A comparison of descriptive text against a caption cannot verify the values in the chart. The four saved keywords arrived as one space-separated field and created one keyword comparison. Count it once.

With download consent, rerun paired standard and Granite checks on the same bytes. Compare only additional actionable findings, false alarms, abstentions, missed changes and time. Mask method labels before independent judging and keep technical-only candidates separate. To test photo ranking, use a separate English report with at least five eligible described photographs. Measure performance on real editorial work with human reviewers before changing defaults.

## Delivered and verified

- Setup shows the selected model file total, cached-file caveat and a concrete heading example. Text alone shows 123.16 MB. Both selections show 276.78 MB including conditional photo comparison files. Runtime files are extra.
- The privacy action remains visible on short screens. Intake explains multi-file selection. The score explanation distinguishes preparation from model use and avoids claiming that a saved description or keywords were judged accurate.
- Selecting a reading-order concern now opens the same page as the comparison. The issue on D opened page 2 in a 1280 × 577 browser. Checked setup and score details at 390 × 844 without horizontal overflow. All 589 tests and the build passed. No thresholds, scores, acceptance rules, model defaults or download permissions changed.
