# Finding misleading statements in public reports

## Combined search and wording checks

[Follow-up results](combined.json) cover all five files, including the full USGS circular. Its structure walk required 52,165 visits. A 75,000 combined visit limit allowed the app to complete all 76 pages without relaxing the depth, parent-tree, content or independent feature limits. Completing analysis does not mean the PDF meets the profile. The command-line run used the local PDF.js WASM files and produced font and image size warnings.

| Reference page and number | Supported (20) | Misleading (20) |
| --- | ---: | ---: |
| Ordinary search, first excerpt | 13 | 12 |
| Ordinary search, within four | 19 | 17 |
| Combined search, first excerpt | 16 | 17 |
| Combined search, within four | 19 | 19 |
| Combined search, all returned excerpts | 20 | 19 |
| Wording prompt during search | 0 | 5 |
| Automatic numerical warning involving draft | 0 | 0 |

**The tool helps an editor investigate a claim. It cannot certify the wording.** The combined search missed the altered nationwide withdrawal share in the long USGS report. It interleaves up to four excerpts per method, removes exact duplicates and promotes wording contrasts and matching figures. The five prompts concern three directions and two qualifications. These are development results on familiar drafts. The automatic rule requires an otherwise matching statement with the same scope and a recognised quantity. It caught the controlled “15 percent more” versus “15 percent less” example, but none of the public-report paraphrases. No new model inference was performed.

A second simulated editor tested the EPA draft. The first excerpt exposed the reversed comparison without a retry. The editor checked the table on page 21 and attached two excerpts. After follow-up changes, the table evidence and comparison were the first two results. At 1280 × 850 and 390 × 844, both designer handoffs included the recovered labels for buildings, roads and bridges, and other structures. Page geometry must still be checked for the association between each label and its value. Nearby text is bounded to the same page and may include unrelated material. The editor sees that text before selecting an excerpt. The earlier handoff and revision file are separate formats.

### Independent wording exercises

Run `node evaluation/public-reports/contrasts.mjs` to score the three pinned sets. Each simulated editor wrote original pairs without seeing the app. Each query is compared with one evidence passage, so this measures prompts in isolation. No human adjudication.

- The [development set](development.json) influenced wording patterns. The final version prompted on 5 of 6 misleading pairs.
- The [first validation set](validation.json) initially yielded zero prompts on 6 misleading pairs. After seeing these misses we added group-order and qualification checks. The replay prompted on 4 of 6, making these development results too.
- The [fresh holdout](holdout.json) produced prompts on 2 of 4 reversed comparisons and 1 of 4 overstated claims. None of the 4 supported or 4 ambiguous controls prompted. The automatic scan raised no comparisons in these three paraphrase sets.

The fresh results are the more informative estimate of transfer, but the sample is small. Changes in dates, attribution, omitted limits and rephrased causes remain important sources of misses. No prompt should be interpreted as a correction.

## Original baseline

14 December 2026 · application commit `7a4f36e` · Node 24.18.0 · [inputs](cases.json) · [results](baseline.json)

**Start with evidence retrieval.** Ordinary search reached the reference page for every scored draft. Standard numerical checks missed every deliberately misleading paraphrase. Even a perfect similarity score would leave most reference passages outside the current AI comparison path. The most useful next experiment is to show nearby sentences and table headings when the number or its meaning falls outside the returned excerpt.

## Sources and coverage

The PDFs were not listed in the earlier evaluation sets. Two independent simulated editors worked from page-separated text without access to the application, producing four pairs per report. Each pair changes a number, scope, direction or qualification. The labels describe the draft relative to the supplied source. The misleading variants were written for the test. They are not errors attributed to the publishers.

| Local file | Public source | PDF pages | Misleading drafts scored | Ordinary search, page and number | Related wording, page and number |
| --- | --- | ---: | ---: | ---: | ---: |
| 1.pdf | [USGS water use circular](https://pubs.usgs.gov/circ/1441/circ1441.pdf) | 76 | 0 | Incomplete | Incomplete |
| 4.pdf | [NHC Hurricane Ian](https://www.nhc.noaa.gov/data/tcr/AL092022_Ian.pdf) | 72 | 4 | 3 | 3 |
| 6.pdf | [NCHS mortality brief](https://www.cdc.gov/nchs/data/databriefs/db521.pdf) | 13 | 4 | 4 | 1 |
| 7.pdf | [EPA materials management](https://www.epa.gov/sites/default/files/2021-01/documents/2018_ff_fact_sheet_dec_2020_fnl_508.pdf) | 25 | 4 | 3 | 4 |
| 9.pdf | [USGS water use fact sheet](https://pubs.usgs.gov/fs/2018/3035/fs20183035.pdf) | 2 | 4 | 4 | 2 |

The full USGS circular hit the structure traversal limit before any pages could be analysed. Its four pairs remain in the file and are excluded from both denominators. The fact sheet is a separate, developer-authored supplement added after that failure and before measuring draft results. It shares subject matter with the circular. On the three completed independently authored sets alone, ordinary search found the page and number for 10 of 12 misleading drafts, related wording for 8 of 12, and standard checks flagged none. These are small, purposive English samples without human adjudication.

## What was measured

| Outcome | Supported drafts | Misleading drafts |
| --- | ---: | ---: |
| Drafts scored | 16 | 16 |
| Standard selector retained the statement | 11 | 11 |
| Standard selector raised a comparison involving the draft | 0 | 0 |
| Granite preparation retained the draft and a reference candidate | 6 | 6 |
| At least one such pair passed the different-value and scope rules | 0 | 2 |
| Ordinary search reached the page within four excerpts | 16 | 16 |
| Ordinary search found page and number first / within four | 11 / 15 | 11 / 14 |
| Related wording found page and number first / within four | 8 / 10 | 7 / 10 |
| Either search found page and number within its four | 16 | 16 |

- **Original PDFs.** The production extractor completed 112 pages across four files. None raised a standard same-fact warning. No one exhaustively labelled the original documents, so this tells us neither their accuracy nor the tool’s false positive rate.
- **Automatic comparison.** For each variant separately, the harness extracts a one-paragraph draft as a new page and prepends its candidate statements to those from the unchanged PDF. Only flags involving that draft count. This isolates the production selector and does not reflow or re-export a PDF. Plain draft searches in the app do not run this automatic check. A separate identical-wording control checks that changing a count triggers the selector and an unchanged count does not.
- **AI eligibility.** The harness prepares the English Granite R2 workload and checks the production quantity comparison rule against candidates containing the reference page and number. Only the changed numbers in the mortality brief and water fact sheet survived both tests. No vectors were computed. This is a prerequisite check for those particular passages, not a model score or an upper bound on matches elsewhere. A reversal can leave the number intact and still mislead readers.
- **Editor search.** The entire draft is the query against the original PDF. A nonzero rank means a returned excerpt contained the reference number on the expected PDF page. Commas in thousands and percent symbols are ignored for scoring. Repeated numbers can match the wrong sentence. Finding a number does not establish support. The combined row allows up to eight excerpts across two separate searches.

For Ian, ordinary search reached page 18 but began after the broadcast audience figure. Related wording recovered it. For EPA, ordinary search reached the page 21 narrative comparing debris sources but stopped before the total. Related wording found the table values without all column labels. Checking the rendered table was necessary to associate 275.3 million tons with roads and bridges and 188.8 million with buildings.

## Reproduce

For the original baseline, use commit `c79eeb9` and compare against `baseline.json`. For the current combined search, save the five linked PDFs with the local names above in a separate directory. From the repository root with dependencies installed, run

```sh
node evaluation/public-reports/run.mjs /path/to/pdfs > /tmp/public-results.json
diff -u evaluation/public-reports/combined.json /tmp/public-results.json
```

The runner checks SHA-256 for the manifest and each PDF, uses local dependencies and makes no model requests. A changed publication needs a new reviewed benchmark version. Set `SHOW_MATCHES=1` for local excerpt inspection on stderr. Keep PDFs and extracted passages outside the repository. PDF.js emitted font warnings on the original run.

## Browser follow-up

A fresh simulated editor used the EPA PDF in the built desktop app at 1280 × 850 under the repository prefix. Given only the misleading comparison, the editor found Table 7, retried with the number alone and downloaded a handoff reversing the comparison. The downloaded excerpt included the numbers without the column names. The editor supplied that context in the replacement and had to re-enter the draft after changing the query. The editor also reported a jump away from page 21 on zoom. This single trial tests feasibility, not human usability or editorial approval.

### Zoom regression check

The original build moved from page 21 to 18 on zoom and to 25 on reset. To repeat the check, open the EPA report, search for `275.3`, reveal the highlighted table and wait for page 21. Zoom from fit to 125%, 150% and 200%, step back twice, then reset to fit. The toolbar should keep showing 21 and the table should remain in view. After preserving the viewport centre across page resizing, all seven readings stayed at 21 on desktop (1280 × 850) and phone (390 × 844) at the repository-prefixed URL.
