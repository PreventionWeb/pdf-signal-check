# Checking a draft claim against a PDF

## What shipped locally

Check a claim searches the recovered text for a draft sentence, keywords or numbers. Up to 350 input characters are accepted. Search ranks 440-character excerpts by shared terms weighted toward rarer words, scans all recovered pages and displays at most four matches. The count includes passages sharing even one term. It uses English stop words and supports comma thousands grouping and decimal points. It does not interpret units, negation, decimal commas, or paraphrases. Inspect the PDF to check context, particularly across columns, excerpt boundaries and footnotes. Small raised numeric links can appear as superscripts when block positions are available.

Editors can select one or two passages, add a question and download a local text file for an author. After the follow-up editor pilot, typing preserves the previous result, selection and note. Submitting a different valid search or leaving the panel clears them. Save before switching tasks. There is no automatic delivery. A separate disclosure can show already computed, experimental AI pairs with the original sentences and page links. The typed query never runs through the model. Neither route changes profile acceptance, issue counts, scores or the fix list. No classifier, new model assets or remote service were added.

## Iterations with simulated reviewers

These are qualitative agent trials, not human usability or purchase-intent data. Both public reports were checked locally with standard checks at a repository-prefixed URL. The draft errors were deliberately introduced in the prompts, not attributed to the reports.

- [NHC Hurricane Milton](https://www.nhc.noaa.gov/data/tcr/AL142024_Milton.pdf), 72 pages, desktop. The initial reviewer could not locate support for attributing all 15 direct deaths to the US. A fresh reviewer using search found page 9 first, including the split of 12 US and three Mexico. The preview stayed on page 1 and extraction made a footnote look like another count. The first automatic jump stopped short as earlier page images loaded. Reserving page space from the rotated PDF dimensions fixed the jump. Verified page 9 highlighted at 1280 × 850 and the raised marker in the excerpt.
- [NHC Hurricane Helene](https://www.nhc.noaa.gov/data/tcr/AL092024_Helene.pdf), 107 pages, phone. The first reviewer found the distinction between total and direct deaths manually but missed the search inside Issues. After adding a mobile shortcut a fresh reviewer saved pages 17 and 18, but initially scrolled behind the results. Search now reveals the result count and first excerpt. At 390 × 844 the query about 250 direct deaths surfaced pages 1, 17, 18 and 19. Verified the page 18 highlight and downloaded the two selected excerpts. The report distinguishes at least 175 direct deaths from the wider total.
- A simulated designer correctly held off changing the figures but found the draft hard to distinguish from the source. The revised file labels editor input and supporting excerpts separately and lets the editor identify the draft location and ask a specific question. A fresh designer distinguished both figures and would wait for confirmation. The team still needs to assign source verification and final approval.

## Reproducible checks and limits

Run `node evaluation/summary-support/retrieval.mjs`. Each existing synthetic evidence text occupies one page in a single 36-page pool. The intended evidence came first for 24/24 general claims and 11/12 rate claims and within four for all 36. This small, familiar set with short, clean passages measures lookup only. It cannot estimate factual accuracy or performance on arbitrary reports.

The component test uses the first two saved Granite R2 vectors from the numerical confirmation set and the production similarity threshold. A separate temporary browser build replayed the selected pair against a two-page synthetic example. Verified the highlighted 48 and 84, second-page navigation and two excerpts in the text download. This exercises the display of recorded results, not fresh inference or end-to-end AI coverage on the hurricane reports.

Report SHA-256 values for repeat checks

- Milton `565196bca8a665250cab912c9d9b4529bfed620e211aa7b7b18a450ddccefa7b`
- Helene `1c26d49eb1c57032c2297c064038a6cb8363660ef044175eb0c72017f417c2cb`

## Follow-up comparison trial

The [retrieval and classifier comparison](../../evaluation/summary-support/README.md#local-evidence-comparison) led to a second, optional way to use Check a claim. It works offline after the app loads. For typed input, Look for related wording uses English word groups and favours matching context such as dates and places. A shared year alone is insufficient. Capitalisation is a weak clue to a name. The method can prefer the wrong scope and miss genuine paraphrases. It does not interpret causality, prove a discrepancy or run a model.

For tagged reports, an editor can choose from up to 12 short paragraphs on the same page as an English Summary, Executive summary or Key findings heading. Long passages, missing tags and unrecognised headings limit availability. Selecting a source searches only other pages. Editing the input returns to all pages. The original source is attached separately to the question, along with one or two chosen excerpts. The existing ordinary search is available when the tagged option is absent.

Two simulated editors reviewed the same two-page synthetic PDF under a repository-prefixed URL in isolated desktop sessions. Both held the summary for author review despite no automatic alerts. The first editor found the two years by trying a second query and saved two broad excerpts. The second chose the summary statement directly. The June 2025 count ranked above the similar June 2024 wording and the editor saved both with the summary. Both editors distinguished grants approved from payments made. The second editor also reported a moving save control. The final phone retest at 390 × 844 used checkboxes above each excerpt and a fixed position in the document flow for the question and download. The saved text contained the correct three passages without unrelated paragraphs.

Neither previously captured hurricane report offered a recognised summary. In the 107-page Helene report, a typed search for 250 direct deaths first returned a paragraph split at a raised footnote. Keeping the linked marker with the following text restored the count of at least 175 direct deaths on page 17. Verified the first excerpt and highlight at 1280 × 850. The phone trial used a browser viewport and mouse input.

## One handoff for several claims

In **Check a claim**, add a decision after each comparison. Hold a claim with a question for the author, supply approved replacement wording or keep the line as written. For a keyword search, replace the search terms in the draft field with a line or location a designer can find. Up to two selected excerpts travel with each decision. The editor decides whether replacement wording has approval. The app does not verify approval or modify the PDF.

Download the combined text file before opening another PDF or reloading. Only added decisions survive a change of panel or a trip to PDF selection and back. They stay in memory for the active source and are separate from the score, analysis report and fix list. An unsaved draft can be lost when leaving the panel.

A simulated editor used the two-page synthetic report to hold an evacuation alert claim with competing years, supply approved grant wording and keep the schools line. An independent simulated designer received just the text file and identified all three actions and the unresolved question about the year, measure and terminology. The editor needed a browser scroll command to reach the comparison. The app now brings matches into view on desktop as well as mobile.

Browser checks under the repository prefix covered editing, cancelling, removal, switching actions without copying a question into replacement text and switching PDFs. Returning from PDF selection originally erased the list. After the fix, returning preserved one decision and a different PDF opened with zero. At 1280 × 850 and 390 × 844, the same selection and note produced identical downloads. These were browser simulations with synthetic data. They do not measure human satisfaction or improvements in model accuracy.

## From a comparison to a designer decision

Numerical checks and experimental AI suggestions now open a decision with both passages attached. An editor can hold both, keep both or choose one excerpt for approved replacement. Each excerpt has a separate replacement draft. Reopening the same page and text pair in reverse order preserves the original numbering. A suggestion alone never becomes a handoff instruction, an issue or a score penalty.

Two independent simulated editors reviewed a local replay of a recorded Granite suggestion on the synthetic Harbor water audit. Both held the 48 versus 84 hospital figures for the author and downloaded both excerpts with page numbers. The first editor knew a suggestion existed. The second started with the publication decision and found the disagreement by paging through the PDF. Both described the clean overview as easy to misread. The final overview points to Check a claim when a locatable suggestion exists. The final cue was visually checked at 1280 × 850 and 390 × 844. Its effect on discovery has not been measured.

The replay supplied a recorded pair in a temporary build after standard checks. It exercised the review UI, without evaluating fresh inference. Production browser checks used synthetic standard comparisons and a mixed handoff with manual search. Editing a replacement into a hold produced one updated decision. Switching target excerpts did not copy replacement wording. A separate unsaved search note stayed out of the replay download. All checks used a repository-prefixed URL.

## Checking a returned proof

Under **Check a claim → Designer handoff**, save the separate revision file before closing the earlier PDF. Keep this JSON file with the editorial records. It contains the earlier filename, file hash when available, decisions and selected text. It omits unselected search hits and page geometry. Existing text handoffs cannot be imported. The revision file limit is 5 MB.

Open the revised PDF normally. Choose **Check a revision** in the list (open **Issues** on mobile), then choose the saved JSON file. Check both filenames. Identical file hashes trigger a warning. Different hashes do not establish that the reports are related, and a locally edited revision file cannot prove author approval.

The app searches recovered text on each page for the original and approved wording, ignoring whitespace differences. It preserves case and punctuation, retains the first matching location per page and may show two related English passages when exact wording is absent. A location label typed instead of a sentence may have no match. Images, changed punctuation, line breaks inside words, poor extraction and passages split between pages can cause misses. Check the original pages yourself. The app never decides a claim is fixed or deleted.

The editor records a verdict and optional note for each decision. Download the text review before switching files or reloading. The summary distinguishes verified, needs work, unverified and pending items. Exact locations are included for decisions with recorded verdicts or notes. The review does not change automatic findings, scores, acceptance or standard reports.

A simulated editor using a synthetic two-page proof and a separate revision file held publication. A disputed alert percentage remained, the approved grant wording was present in the summary, and a specific school reopening date had become a broad seasonal statement. The editor identified duplicate suggestions and a misleading completion count. The revised interface suppresses redundant alternatives when approved wording matches and reports verdict totals in the overview and download. Desktop and phone checks at 1280 × 850 and 390 × 844 under a repository-prefixed URL confirmed identical text downloads, highlight navigation, recovery from the wrong JSON file and a summary of one verified decision and two needing work. This was a browser simulation with a small synthetic report.

## Guided summary review

Choose **Review summary claims** from the overview or issue list when offered. Each suggestion has a question or check, such as whether the report documents payment or only approval. Compare with other pages, inspect the originals and select supporting excerpts for the designer. Recording a decision advances to the next suggestion. The count includes decisions held for the author. A full count does not mean the PDF is ready to publish. The guide and **Check a claim** share the same handoff.

This optional review runs locally without a model and leaves automatic findings, scores and acceptance unchanged. It uses English wording and numeric cues to prioritize up to 12 short tagged paragraphs or list items under Summary, Executive summary, Key findings, Highlights or Abstract headings on the same page. Wrapped lines can share one structural owner. Long passages, missing tags, unusual headings, continuation pages and image text can be missed. A search excludes the statement’s own page. Use **Check a claim** to search manually, including on the summary page.

In the five local [public report cases](../../evaluation/public-reports/), only report 6 offered the guide. It recovered five wrapped findings on page 1. Report 1 labelled its abstract as ordinary prose. These observations measure availability in this set, not claim accuracy or typical coverage.

On a synthetic proof with no automatic alerts, a simulated editor held two claims for the author (wrong reporting year and payment versus approval), kept the schools statement and checked the three remaining lines manually. The downloaded handoff included the source pages. The editor found that broad highlights included unrelated figures. Summary comparisons now put complete, equally relevant individual excerpts ahead of the surrounding passage. A mobile check at 390 × 844 covered comparison, handoff download, editing, removal and switching to manual search. These are simulated sessions, with no human satisfaction data.

A second simulated editor reached the same decisions after the change. The automatic outline landed on a specific line for each of the three suggestions. The downloaded handoff contained the four individual supporting lines. Small preview text and the repeated wider passage still added reading effort.

## Follow-up on coverage and readability

The guide now also recognizes a standalone summary label tagged as an ordinary paragraph when the type is at least 20% larger than the following body text. A “Summary of …” title admits only an opening list. Unpunctuated bullets require a shared structure owner. If short items yield no guided claims, the picker tries sentence boundaries in complete paragraphs up to 4,096 characters. These English heuristics can miss headings and misread sentence boundaries. A highlight covers the original lines, which can include adjacent words.

Rechecking the same five public PDFs yielded suggestions in three reports, up from one. Report 1 supplied 11 statements from its abstract, report 6 retained five key findings and report 9 supplied four opening bullets. Reports 4 and 7 still require manual search. This is a small development set. The counts measure suggested starting points, with no judgement of factual accuracy or completeness.

**Show wider context** keeps overlapping passages available without counting them again as separate matches when an equally relevant complete excerpt is available. Selected context is visible on editing. A simulated editor again held the two disputed claims and downloaded the four relevant source lines. The editor found that fixed 200% zoom cut off line endings. **Enlarge excerpt** now fits the selected line or column up to 200% and **Restore view** returns to the previous scale. Very wide selections may gain little magnification. Other text outside the selection can require scrolling.

In a fresh desktop retest the two highlighted lines fit at 141% and 155% respectively, without sideways scrolling. The longer line was partly outside the view when the shorter one was selected. In the mobile fact sheet check, the narrow column fit at 200% and restored to 100%.

## Local report trial

Ten locally available reports were selected across disaster risk, climate, preparedness and organizational reporting. Standard analysis finished on nine. A 1,129-page document exceeded the 500-page limit. An independent text check located an executive summary or abstract in seven of the nine. Guided review initially appeared in one and now appears in those seven, offering 31 starting points. Two documents without a recognized summary still support manual search. Files, names, excerpts and handoffs were excluded from the repository.

Of 23 suggestions containing digits other than four-digit years from 1900 to 2099, 19 shared at least one such number with a top-three visible excerpt from another page. Two of the other four had no matching number elsewhere in recovered text. In the remaining two, the same digits described unrelated subjects or units. This is a retrieval diagnostic on the development sample. It cannot establish support, contradiction, recall or general accuracy.

The guide follows nested headings until the next peer heading and recognizes numbered labels. On pages without tags, it tries only the aligned opening column below a prominent summary label. It skips paragraphs interrupted by raised numbers and can miss later columns, repeated headers and continuation pages. Years alone and terms like “all-hazard” no longer trigger suggestions. Full items are preferred, with additional sentences from long paragraphs on the same summary pages.

An editor simulation distinguished reporting countries from all countries by comparing two original pages. The trial exposed interrupted excerpts and a decision form far from its selections. A selected-evidence disclosure now shows the chosen excerpts with their page numbers. Summary matches can extend by up to three aligned lines to finish a sentence (600 characters total). Two adjacent search results can yield one focused paragraph when numbers appear on both sides of the break. The original windows remain available. On a mobile retest, the highlight covered the cost comparison above a chart, excluding the chart itself. Narrow columns can use up to 400% excerpt zoom within the existing render limits, so sharpness varies.

A second simulated editor reached the same decision and verified both selected passages in the downloaded handoff. Their feedback prompted two more changes. Side markers now avoid drawing across adjacent lines, and the desktop guide moves the preview to the next suggested statement after saving. A browser retest at 400% returned from the evidence page to the next summary claim and kept the narrow-column mobile comparison in view.

## Scaling the check and explaining evidence

A standard browser run opened a 1,129-page tagged report and rendered its last page. Raising the page limit alone had exposed a second stop in the tag walk. The local diagnostic counted 78,515 structure visits, 107,822 feature objects and more than a million drawing and text operations. The revised parser budgets are in [the profile](../PROFILE.md). A separate engine run finished in about 14 seconds on the development machine. Process resident memory at completion was about 731 MiB. This is a Node process observation, not browser memory, peak usage or a device guarantee. The mobile trial used synthetic files at the page boundary. Large documents may reach a separate complexity limit, and the serialized batch retention budget still applies.

A synthetic 1,200-page file completed. A 1,201-page file stopped before page inspection. The limit screen explains how to export smaller chapters, retains the original file and warns about comparisons spanning chapters. In a mixed batch the oversized file was marked incomplete, the other file completed and the explanation linked back to the batch. No partial score or publication approval is shown for a stopped check.

English comparison prompts describe the retrieved text only. They distinguish repeated wording, numerical overlap, different dates, percentage wording and missing figures. Some number-like values are ambiguous. A shared year, a different denominator or a figure in unrelated prose can mislead. The prompts cannot check original source data, infer unit conversions, establish independence or make an editorial decision. They require no model and do not change scores, profile acceptance or the designer’s instructions.

In simulated journeys, an editor questioned the wrong year and a payment claim supported only by approvals. A second workflow recovered from the limit with two chapter PDFs. Editor feedback led to more specific wording when an excerpt has different numbers, a reminder that automatic checks cannot verify facts, compact settings for standard-only batches and a visible list of queued filenames.

Fresh simulated editors completed both workflows. The second proof review distinguished an independently unverified repeat from a conflicting year and an unconfirmed payment. The mobile chapter check completed both files. After feedback about identifying the files, the final mobile check showed both names at setup and above Start queue. The desktop guide now fits the selected excerpt automatically and keeps the review heading visible. Retests on a short proof and a multi-column annual report used 141% and 400% respectively. Restore view and manual zoom remain available. No human participants or new model downloads were involved.
