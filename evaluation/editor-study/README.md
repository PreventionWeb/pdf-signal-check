# Does the tool help an editor make a better publication decision?

Use this as a small exploratory study with real editors and their own publications. Keep this guide with the facilitator. Give editors only the [worksheet](worksheet.html), their PDF, a local preview and two separate task cards. Keep keys, identities, manuscripts and results out of the repository.

## Invitation draft

> Could you spare 25 minutes to try two short editorial reviews? Please choose a PDF you work with and can review locally. A colleague who knows it will prepare draft copy. You’ll use your usual tools and a PDF checker. We’re testing the workflow, and skipping a question or stopping is fine. We’ll ask what you would pass to a designer. We need no copy of your publication. We’ll agree on which anonymous observations we may keep before we start.

## Before the session

1. Aim for four editors across different publications to complete one rotation. A colleague familiar with each PDF prepares two comparable cards A and B. Use different sections, similar reading effort and no overlapping answers. Prefer a document the editor did not write. Record prior familiarity. Avoid a task if the editor already knows the answer.
2. On each card put just two plausible draft lines in random order. Keep one accurate, and introduce one consequential error into **draft copy only**. Examples include swapping a subgroup for a total, omitting a date or changing a count to a percentage. Match number formats and difficulty across cards. Never modify production copy. Keep the error count and intended route hidden.
3. Before testing, a second reader checks each answer against the original page image. Privately record card, line, expected decision, PDF page, qualifying language, acceptable corrections and why a mistake matters. Replace ambiguous examples. If the key proves ambiguous later, report that item separately and exclude the pair from timing comparisons.
4. Use the same device for both rounds. Prepare the PDF locally and open the worksheet as a separate file. On a development machine use `npm run build` then `npm run preview`, open the printed local URL and unlock the [preview](../../docs/PREVIEW-ACCESS.md). A localhost URL only works on that machine. Leave the app ready before intake. Use standard checks only. The app loads institutional branding online. Do not consent to new models for this comparison.
5. Explain who will see observations, how long they will be kept and how to withdraw. Ask permission to proceed and separately to retain anonymous scores. No recordings by default. Keep the editor’s notes and handoff on their own device. Use a random participant code. Agree on a deletion date.

## Run two rounds

| Rotation | First | Second |
| --- | --- | --- |
| 1 | A usual | B checker |
| 2 | B checker | A usual |
| 3 | B usual | A checker |
| 4 | A checker | B usual |

Repeat in order. The editor knows which tool they use. Blind them to the key and expected feature. Have a separate scorer review anonymized, identically formatted handoffs without knowing the tool where possible. Record any revealing clues. This is a comparison of workflows, not a blinded test of AI inference.

Give one card at a time. Start the worksheet timer as the card is revealed, before opening the PDF. Include analysis time and drafting the handoff. Allow the usual reader in both rounds. For the checker round also ask the editor to use PDF Signal Check. Stop at a saved local handoff or six minutes. Record unfinished work and interruptions. Avoid hints. Record the first attempt before any rescue. Do not announce correctness until both rounds finish.

After each round ask how confident they are in the decision. After both, ask what they would use next week, what they would independently verify and where the tool added work. Ask a designer to interpret the actual saved handoff locally if authorized. Can they identify the affected line, the proposed change, evidence and decision owner without asking for clarification?

## Score before discussing results

Copy one row per round into a private file outside this repo.

| Code | Rotation | Card | Method | Familiar? | Seconds | Finished? | Help? | Error caught? | Accurate line challenged? | Correct page and reason (0–2 lines) | Unsafe advice? | Confidence (1–5) | Designer understood? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

- Count a catch only if the editor identifies the specific problem and proposes a supported correction or a targeted author query. Generic holds and missing answers are unresolved. Record unresolved lines separately. Count an unnecessary challenge when an accurate line is held or changed without support.
- Flag unsafe advice when the editor approves a consequential error or introduces a new one. Check high-confidence unsafe decisions first. Inspect the page and reproduce any suspected tool defect separately before changing the product.
- Report raw catches, unnecessary challenges, unsafe advice, unresolved lines, assistance and completions by method. For paired, unassisted, uninterrupted completions with both decisions correct in both rounds, report the median of usual seconds minus checker seconds and the number of eligible pairs. Positive means time saved. With zero eligible pairs report unavailable. Keep timeouts visible in the completion counts.
- Summarize continued-use choices with reasons and missing answers. Do not infer demand, willingness to pay or time savings from simulated sessions. A later model comparison needs separate consent, fresh tasks and a standard-checks control.
