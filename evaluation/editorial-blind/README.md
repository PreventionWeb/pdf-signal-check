# Editorial comparison exercise

Two independent agents wrote fictional English cases inspired by report topics. Each set has six planted errors and six valid comparisons. Each generated two-page proof contains six claims, shuffled evidence and one labeled bar. No case keys appear in the proofs. Only the development set informed the first changes. Both inputs were hashed before opening the reserve set, which stayed withheld until commit 753a72e.

Run from the repository root with dependencies installed.

```sh
out=$(mktemp -d)
node evaluation/editorial-blind/run.mjs dev "$out" > "$out/dev.json"
node evaluation/editorial-blind/run.mjs reserve "$out" > "$out/reserve.json"
```

An optional third argument points to an app checkout with its dependencies. Use this harness across versions. The runner generates PDFs locally and passes their bytes through standard analysis, summary selection and editor search. Results list prompts in case order.

| Version | Set | Targeted prompts on errors / 6 | Prompts on valid comparisons / 6 |
| --- | --- | ---: | ---: |
| 0c3bf95 | Development | 1 | 0 |
| 753a72e | Development | 6 | 0 |
| 0c3bf95 | Reserve | 1 | 1 |
| 753a72e | Reserve, first look | 5 | 1 |
| a6ff8ec | Reserve, after tuning | 6 | 0 |

All versions offered all claims and ranked the expected sentence first in every case. No automatic same-fact checks fired. A targeted prompt requires the expected sentence within the first three focused excerpts and its category's prompt title. Controls count any of the six tracked titles on the matching excerpt. This does not score unrelated excerpts or measure comprehension. The chart cases include prose giving the number and do not test visual inference.

The reserve miss applied an inner gulf percentage to the coast. The unnecessary prompt compared equivalent costs in millions and billions. Once used for tuning, these cases became regression tests. Use fresh proofs for future blind measurements.

## Simulated editor sessions

One baseline agent completed the first development proof correctly. Two fresh agents each completed one reserve proof on 753a72e. All 12 reserve decisions agreed with the key. Both downloaded designer handoffs citing pages 1 and 2. They worked from the browser without access to the keys. These are separate tasks with different reviewers, so they cannot establish a change in human accuracy or satisfaction. The development key also assumes that school participants are pupils, which the evidence does not explicitly establish.

Editors noticed image descriptions first. They found the summary review and appreciated specific prompts, but the queue sometimes jumped between lines and automatic zoom could clip surrounding text. The follow-up moved the decision shortcut beside the selected excerpt, kept mobile navigation clear of the header and explained axis labels when a figure is attached. Verified on desktop and phone-sized browser views, including a downloaded text handoff. No optional model inference or human participants were involved.

## Proactive comparisons

The overview uses the first focused passage from the same local search. It offers selected comparisons, never changes a structural finding, and removes suggestions when the editor records a decision. A suggestion is counted as a hit only when the top excerpt contains the expected evidence. Any suggestion on a valid control counts against this measure. The separate automatic field still refers only to the engine's same-fact checks. The command above also accepts `fresh`. That file uses generic text labels, so its original category-title metric is unavailable.

| Review code | Development errors / 6 | Reserve errors / 6 | Water proof errors / 3 | Suggestions on controls / 15 |
| --- | ---: | ---: | ---: | ---: |
| f870a6a | 5 | 6 | 0 | 0 |
| 31673b6 | 6 | 6 | 3 | 0 |

Only the water proof was new for this round. A separate agent authored it before the first UI checkpoint. The first run missed projected savings, a decimal shift and a month quoted from a longer period. The last row is a tuned replay on known cases. Do not extrapolate these scores to new reports. The harness measures selection logic without the browser worker's time limit.

Two separate simulated editors reviewed that proof on desktop, first on f870a6a and again with the arithmetic and period changes. Both recorded six decisions matching the key and produced text handoffs citing both pages. The first encountered a percentage-point change labeled as a percentage. The second found the three suggested comparisons helpful but the relationship to the issue count unclear. The follow-up distinguishes the six shortlisted claims from the three suggestions and the single PDF check. Browser replay covered a repository-prefixed build at 1280 × 850 and 390 × 844 using clicks, not native touch. No model or human review was involved.

The optional English comparison worker requires complete analysis, up to 30,000 blocks and 1.5 million text characters. It stops after 15 seconds or when the review changes. Failure or excess size leaves manual comparison available. Four local reports spanning 45 to 351 pages completed the search logic in 67–796 ms on this machine, excluding PDF analysis and worker startup. They generated no suggestions. Their factual accuracy was not assessed.

## Five-role UX review, 14 December 2026

Baseline `6aa5fb9`, final application checkpoint `2ccfd8a`. The trials used separate browser sessions at a local repository-prefixed build, with standard checks only. Desktop was 1280 × 850 and phone width was 390 × 844. Participants were fresh agents working from visible UI and authorized local artifacts. This exercise cannot establish human satisfaction, native-device behavior or model accuracy.

| Role and material | First attempt | Change and verification |
| --- | --- | --- |
| Newcomer, dev1 on mobile | Scrolled twice to choose a file. Found the 63 versus 36 discrepancy despite a high consistency score. Needed Page only to see the chart label. | Verified the first-screen action focuses the existing chooser on both layouts. The chart and saved description now appear separately. Verified the value, axis and label with Issues still on. |
| Director, reserve1 on mobile | Held release over three discrepancies. The single PDF issue seemed reassuring and the excluded checks were unclear. | A second director identified all three discrepancies, distinguished the fix list from the editorial handoff, and correctly explained the 19 scored checks out of 22 and that no AI ran. The final replay checked the renamed Review menu and return to the claim list. |
| Deadline editor, fresh on desktop | Saved six decisions to a text handoff and revision file, including the approved 36 million litre correction. A secondary excerpt concerned a different quantity. | The relevant forecast opens first. Verified that the unrelated reservoir excerpt remains accessible under wider context. Checked author hold counts on returning to Overview. |
| Designer, actual text handoff and original rendered proof | Recovered the one approved edit, three holds, two unchanged lines and return instructions. Matched lines by quote. An extracted heading appeared in the evidence. | A newly downloaded handoff identifies action numbering and cites the reservoir sentence without the stray title. |
| Returning editor, revised proof and actual saved revision file | Restored all six decisions. Recorded three verified, two needing work and one unverified. Advancing left the viewer on a different page. Expected a possible match in the downloaded review. | Replayed navigation from page 2 to the next page 1 claim. The text review retains explicit notes and exact-match locations. The UI explains how to quote tentative wording. Verified a new note and the count of five untouched items in a partial download. |

For the revised proof, replace the second and fourth claims in fresh.json with the forecast sentence from the evidence and “The new ridge reservoir holds 36 million litres.” Keep other content unchanged. The earlier author did not approve the forecast. One useful ambiguity emerged in the original fixture. The valve arithmetic is correct, but the prose describes two banks as charted and the chart only shows one. The editor reasonably held this for clarification. The fixture key measures numerical agreement only.

The mobile controller's ordinary wheel command sent events at (0, 0), outside the drawer. In a separate replay, a wheel event at (180, 480) and an emulated touch drag inside the drawer moved its scroll position from 0 to 330 to 730 while the background stayed at 939. Physical touch remains untested. Explicit enlargement can still require horizontal panning.

Verification covered 716 passing tests in 82 files and a production build with the existing large-chunk warning. No optional downloads, user PDFs, exported decisions or screenshots are included here.
