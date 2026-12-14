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
