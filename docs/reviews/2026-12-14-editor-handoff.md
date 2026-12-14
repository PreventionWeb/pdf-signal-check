# Can an editor give a designer enough information to act?

Five simulated participants used a synthetic publication. These observations identify problems to investigate and do not estimate how often people will encounter them.

## Trial design

The baseline was 12d957b with the existing local lockfile change. We served local Vite production builds under /pdf-signal-check/ in Chromium. Each editor started in an isolated agent-browser session with the preview PIN and a copy of the bundled Partly prepared sample named brief.pdf. Desktop was 1280 × 850 and narrow was 390 × 844 with mouse and keyboard. Participants viewed screenshots, used visible controls and had a two-repeat stop rule. No optional model downloads, external sharing or product hints.

The editor's job was to decide what needed attention before publication and prepare a designer handoff. Success meant finding the chart, locating the sequence problem, separating editorial decisions from corrections and producing a usable file. Designers received rendered pages in order (Poppler, 1000–1100 pixels on the long edge) and original PDF page images with no covering note. They had to identify changes, decisions, optional work and what to return.

## First attempts

| Role | Expectation and action | What happened |
| --- | --- | --- |
| Desktop editor | Check without AI, download the list and investigate the second issue. | Cleared AI choices and downloaded the list unaided. The side-by-side comparison made sense. Show reading order opened page 2 with Issues still active, a counter of 1 and a note across the left column. The editor also spotted the synthetic source warning. |
| Narrow editor | Tap the first issue to identify the image. | The list stayed in front. Two scroll attempts moved the background. The editor stopped with the right categories but could not verify the content or prescribe corrections. |
| Designer | Read the desktop editor's three-page download, then consult the original. | Found one fix and three checks. The chart crop cut through its caption. The original established the measure and the instruction to read the left column first. The reader flagged the risk of losing an Acrobat-only correction on re-export. |

The initial desktop failure to expand a disclosure was an unsupported automation command. Clicking worked. A narrow retest also needed the visible label to operate a mode switch. Neither is counted as a confirmed broken control.

## What changed and what the next round found

1. **Reveal the requested evidence.** The default selection already had the first issue's ID, so the detail effect never ran. Each activation now requests focus. The narrow sheet reserves space for the bottom bar. A fresh narrow editor reached the image detail, compared both sequences, checked both metadata conflicts and downloaded a list.
2. **Follow through to the page.** The viewer ignored the requested overlay and counted only pages that reached a fixed line near the top. It now draws the requested sequence separately from issue pins and tracks the most visible page. The second editor exposed two more gaps. Opening a chart from the top stopped at the scores because the calculation used the toolbar's offscreen position. Document properties changed selection without scrolling. Both were reproduced and corrected. Coordinator checks from the top reached the chart on page 1, the properties table and the numbered page 2, including keyboard focus and repeat selection.
3. **Make the handoff conditional.** The screen and export now distinguish what to check from what to change. The designer should confirm the byline and edition with the editor and verify order against the original. Exported figure crops have more surrounding context. A fresh designer reading the coordinator's revised download identified mean water visibility and all three values, confirmed the intended sequence from the original, deferred both editorial decisions and requested a fresh export. Both readers noticed that the third check fell on another page. The final PDF repeats the section heading there.
4. **Make standard checks visible.** Editors discovered the no-AI route by clearing preselected options. Setup now directly offers standard checks for the current intake and explicitly names download consent. Existing defaults and analysis rules are unchanged. The coordinator used the shortcut with Enter and verified standard results.

## Verification and next study

The coordinator downloaded and rendered the concise and full reports, inspected the chart, author and title crops and checked the continued section. The final sample still had one fix and three checks. Optional improvements and the inconclusive hidden-text result stayed out of that total. The automated suite passed 586 tests and the production build succeeded.

The last adjustments were coordinator-tested. No physical touch device, screen reader, model accuracy, live email transfer or authoring-tool round trip was tested. Rendered pages do not establish PDF tag quality. Extra context cannot guarantee a caption in every layout.

Next, give a human editor and designer a representative report they can edit. Ask them to resolve disputed values and return the new export. Observe whether they can find standard checks unaided, explain the two sequences and recheck the corrected file without treating an inconclusive finding as a task. Both simulated readers needed help from the original to interpret the sequence. Keep it available.
