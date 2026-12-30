# Browser-local hybrid semantic screening

## Default evaluation workflow

The first file, sample or batch waits for setup before processing. Setup offers Bekko a8m text comparisons and a separate image-model permission. Explicitly allowing downloads starts a skippable synthetic text speed test before the selected PDF; a valid saved receipt for that model avoids repeating it. Continuing saves consent for automatic eligible AI checks after standard analysis on this and later PDFs. Skipping AI applies only to the current intake and does not save an AI-off default. Opening Settings or restoring preferences never starts model downloads.

The speed test measures text responsiveness, not image-model speed, accuracy, document ETA or RAM capacity. Receipts expire after 30 days or a browser/model configuration change. Source bytes, text, language assumptions and reports remain session-only. Old MiniLM, Granite, standard-only and earlier consent settings require fresh permission for the current model; historical report provenance remains unchanged.

A missing declared language still requires an explicit English assumption; an unsupported language never causes a silent model substitution. Preflight rejects no-input text requests before creating a worker. Image pools that fall below five after cropping do not initialize a worker; pixel filtering also avoids description encoders when fewer than five usable crops remain. Failures and cancellation preserve completed standard results and earlier completed inference, with source/attempt guards. AI checks can be skipped while running.

Batch processing remains sequential with frozen attempt settings and explicit consent. Skipping AI for a batch does not change the next batch's default.

In this workflow, `requireInference` requests title relatedness even when title
identity rules already settled the title. That separate `titleAI` advisory
records actual model execution and never overwrites `title` identity findings,
wrong-year warnings or profile acceptance. Insufficient comparison evidence
still abstains; no artificial model inputs are invented merely to claim AI ran.
The underlying assessment API and historical developer corpus continue to
support the prior hybrid rules-first mode when that flag is absent. Existing
recorded corpus metrics have not been rerun or relabeled for this new workflow.

## Model policy and historical hybrid mode

The app offers Bekko a8m with explicit download consent before automatic inference. All four text comparison groups are included in the single-PDF default; batch runs freeze their displayed check selection. Running an eligible check may download model/tokenizer/runtime assets. PDF text stays in a dedicated local worker. These are embedding encoders, not generative LLMs: they screen relatedness and cannot certify identity, reading order, roles, factual claims, or freedom from hallucinations. Text profile 0.2 remains independent.

## Pinned encoders and historical compatibility

Bekko a8m is the app’s text encoder. Granite R2 and MiniLM remain in the registry for historical reports and reproducible developer evaluations; they are not offered in normal setup.

| Model | Pinned browser export | Graph / tokenizer bytes | Configuration |
| --- | --- | --- | --- |
| MiniLM, English | `Xenova/all-MiniLM-L6-v2` revision `751bff37182d3f1213fa05d7196b954e230abad9` | 22,972,370 / 711,661 (~23.68 MB combined) | q8, WASM, attention-masked mean pooling, L2 normalization, 384 dimensions, no prefix, 256-token application cap |
| Granite R2, multilingual | `onnx-community/granite-embedding-97m-multilingual-r2-ONNX` revision `536a9f241cb3f02a9c5995a1e708c784bd274859` | 97,858,099 / 25,301,671 (~123.16 MB combined) | q8, WASM, first-token CLS pooling, L2 normalization, 384 dimensions, no prefix, 512-token application cap |
| Bekko a8m, multilingual (current) | `hotchpotch/bekko-embedding-v1-a8m` revision `c721113d59a1d91b447450324f51c4b3332c924a` | 130,099,079 / 34,363,442 (~164.46 MB combined) | fp32 layers with a compressed vocabulary table, WASM, mean pooling, L2 normalization, 384 dimensions, no prefix, 512-token application cap |

Sizes are decimal bytes from pinned Hugging Face model-tree artifacts, excluding runtime/configuration assets, and are not RAM estimates. Transformers.js and the approximately 26.86 MB uncompressed WASM runtime add cost. Browser caching is implementation-dependent. Performance must be measured on the user's hardware; model size alone is not a latency benchmark.

The registry is [models.js](../src/engine/models.js). MiniLM has explicit English coverage. Bekko uses the same 52-language list: every one appears in its published training data, but its authors describe support as uneven and publish no per-language list. Granite enables the 52 enhanced-support languages named by IBM, including German; Norwegian `nb`/`nn` variants map to its `no` coverage. IBM's wider 200+ language pretraining is not treated as a tested blanket capability. Missing, invalid, or out-of-coverage language declarations prevent model inference while deterministic title rules still operate. For a missing declaration only, single-document review offers an explicit English assumption for optional screening. The language dialog appears when automatic text comparisons need a missing-language decision and repeats download costs; confirming English can start the requested comparisons. Changing only the stored in-session assumption does not start work. It cannot override an existing declaration, changes neither PDF metadata nor profile acceptance, and resets on source changes. The result records `languageContext` with the original declaration, screening language and `user-assumption` source; review and PDF/PNG/JSON receipts retain that distinction. Batch defaults continue to require a supported declaration. This is a declaration/assumption guard, not language detection or proof the content uses that language.

Primary references: [MiniLM browser export](https://huggingface.co/Xenova/all-MiniLM-L6-v2), [original MiniLM](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2), [IBM Granite card and unprefixed examples](https://huggingface.co/ibm-granite/granite-embedding-97m-multilingual-r2), [Granite pooling configuration](https://huggingface.co/ibm-granite/granite-embedding-97m-multilingual-r2/blob/main/1_Pooling/config.json), [Granite browser export](https://huggingface.co/onnx-community/granite-embedding-97m-multilingual-r2-ONNX), [Transformers.js feature-extraction implementation](https://github.com/huggingface/transformers.js/blob/main/packages/transformers/src/pipelines/feature-extraction.js).

## Rules first, AI where useful

- **Title:** credible first-page H/H1 or cover lines (font height at least 85% of the maximum) supply candidate evidence. Rules establish normalized string agreement or preserve Info/XMP, year, term-substitution and edition warnings before AI. Settled title comparisons skip embedding computation. Only ambiguous multiword titles are screened for relatedness; later references/body-size lines cannot establish identity.
- **Subject:** compares Info Subject with bounded opening excerpts. A related passage supports the topic in that opening scope, not every section of the PDF.
- **Keywords:** comma/semicolon/newline delimiters define up to twelve terms or phrases, screened independently. Space-only metadata is one undelimited phrase; the app does not invent individual keywords. Related terms cannot average away separately flagged terms. Individual false positives remain possible. Evaluated/total/skipped counts are exported; skipping terms prevents an all-related aggregate.
- **Headings:** up to six supplied tagged heading/following-text pairs receive a bounded topical comparison. At least 80 body characters, same-page evidence keys and an actual H/H1–H6 role are required. Single-word/common generic headings are skipped. These are topic clues, not role correctness, order validation or factual reasoning. Supplied/evaluated/skipped counts are exported; skipped pairs keep overall assessment uncertain.

Author/byline identity, numbered-step order and text visibility remain deterministic advisories. Embeddings cannot override those rules or profile acceptance. No custom-question answering or generative summarization is provided.

- **Title variants:** title pairs that [consistency rules](CONSISTENCY.md) leave unresolved (saved title, cover, running header worded differently) are compared with the title thresholds when the title check is requested, at most eight pairs. Results are `nameItems` keyed by `nameId`; related pairs become minor, weakly related pairs a concern. Rule-based concerns are never overridden.

- **Flag-only jobs (October 2026):** whenever at least one AI text check is selected and the language is supported, the request also carries image descriptions with captions (`figures`), unresolved contents entries with the headings on their expected page (`contents`) and sentences stating quantities (`facts`). Results are `figureItems`, `contentItems` and `factPairs`, bounded by each model's `budget`. Caption/contents coverage receipts distinguish candidates, evaluated pairs and skipped pairs. Clearing all text checks prevents these accompanying jobs from invoking a model. Saved descriptions and keywords are now always compared with passages from across the PDF (`documentEvidence`), not only the opening pages. See [consistency](CONSISTENCY.md).

## Bounds, provenance and uncertainty

Metadata queries are at most 350 characters; credible titles at most 200 characters/25 words. Opening evidence uses pages 1–2, at most 100 blocks, six excerpts of at most 800 characters, requiring 80 characters. Heading bodies are independently capped at 800 characters; automatic grouping examines the document with at most 400 logical blocks per page, then uses the selected model’s spread section budget (MiniLM 40, Granite 20, Bekko 60 in unbroken runs of 20). Transformer batches contain at most four texts, limiting padding and attention cost.

The worker explicitly tokenizes with truncation and the selected 256/512-token cap. Every embedded input exports input token count, consumed token count, truncation flag and decoded consumed text. Query and evidence results reference this provenance. Decoded consumed text normalizes tokenizer spacing and excludes special tokens; it is not a byte-exact substring or character-offset guarantee. Original evidence and token-consumption limits remain inspectable separately.

Each check is `match` (rules only), `semantically-related`, `suspected-mismatch`, or `uncertain`. A high cosine score is relatedness, not a probability or identity proof. Missing/unsupported evidence stays uncertain. Heading genericity, later-document topics, mixed languages, names, translations, negation and editions remain limitations.

Provisional, **uncalibrated** policies differ by model:

| Model | Title weak / related | Topic weak / related |
| --- | --- | --- |
| MiniLM | below 0.35 / at least 0.75 | below 0.20 / at least 0.45 |
| Granite R2 | below 0.50 / at least 0.90 | below 0.45 / at least 0.80 |
| Bekko a8m | below 0.37 / at least 0.58 | headings: exchange gain of at least 0.30 (see below) / at least 0.53; description and keywords below 0.20 / at least 0.38 |

**Headings with Bekko** are not judged on their own score, because sections of one report share vocabulary. The app asks whether a heading and one within five sections would fit better if exchanged: how much better the other text fits this heading, plus half of how much better this text fits the other heading. It skips a section and its own subsections, repeated headings, the publication title, and labels such as contents pages. The model receives a tidied heading (split capitals rejoined, numbering removed); the report keeps the printed one. MiniLM and Granite keep their earlier rule. See [the evaluation](../evaluation/heading-placement/README.md).

Bekko's cut-offs and their limits are recorded in [the threshold record](../evaluation/bekko-thresholds/README.md). They are provisional.

Intermediate scores remain uncertain. These manually selected policies are conservative starter heuristics, not empirical PDF calibration or comparable confidence across models. General retrieval benchmarks do not validate these thresholds. Maintain separate labeled evaluation for each model/precision/backend before operational gates.

## Integration contract and lifecycle

Worker input: `{requestId, modelId, checks, metadata, candidates, openingEvidence, deterministicTitle, sections, names, languageAssumption}`. Model IDs are registry keys `minilm`, `granite-r2` and `bekko-a8m`; checks are `title`, `subject`, `keywords`, `sections`. `sectionEvidence(pages)` can create bounded heading/body pairs from tagged logical blocks. Unsupported model/check IDs fail explicitly with no silent fallback.

Result schema 2 preserves `title`, `subject`, `keywords`, `assessment` (title alias), `ranked`, `note`, plus `sections`, `keywordItems`, `sectionItems`, `nameItems`, coverage counts, requested checks, selected pinned model/thresholds, `inferencePerformed`, embedded text count and per-input token provenance. Per-field `method`/`inferencePerformed` distinguish rules, skipped checks and actual AI. Evidence preserves page/node/content keys/block IDs.

The worker caches one loaded encoder. Same-model runs reuse it; switching models disposes the previous encoder before loading the chosen one. Failures dispose the current instance and report an error without substituting another model or manufacturing results. Every progress/result/error echoes requestId. UI cancellation terminates the worker and guards stale responses by request/job/worker identity.

## Deferred alternatives

[Potion-base-2M](https://huggingface.co/minishlab/potion-base-2M), revision `389b9f64be5aa4ae7a6bc6fe95ef20ce485ae5da`, offers a 7,563,349-byte ONNX graph and MIT licensing. Its static `model2vec`/`StaticModel` configuration has no mapping in installed Transformers.js 4.3.2, requiring separate verified integration. It remains a smaller-download comparison, not a contextual drop-in. The MiniLM q4 export here is larger than q8; precision labels do not imply download size. Multilingual E5-small is a useful future control but needs its own prefixes, model verification and policy calibration; it is not shipped in this cycle.


## Resource and policy measurements

App 0.6 shares the pinned embedding runner between semantic screening, an explicit fixed-synthetic browser benchmark and the developer evaluation harness. The benchmark never consumes uploaded PDF content, measures combined load/initialization separately from warm computation, leaves RAM unknown and makes no document ETA/device certification claim. The runner validates each batch before publishing completion. See [semantic evaluation](EVALUATION.md) for separate development/held-out policy outcomes; benchmark timing cannot calibrate semantic thresholds.

## Evidence-context safeguards — 22 October 2026

Numeric statements retain bounded tagged-heading context and, when it shares the same physical paragraph block, the preceding sentence. Sentences spanning conflicting tagged heading owners, or concatenating a safely located heading with another column, are excluded. Heading context is withheld when safe geometry proves separate ownership. The measured sentence is embedded first, followed by up to 480 characters of source context; token receipts still expose truncation. Recorded numeric concerns retain context alongside the exact original sentence. Distinct single-hazard contexts and disjoint explicit observation times abstain from a conflict; these English heuristics do not establish measurement identity. Genuine same-context conflicting values remain eligible.

Current release presentation: embedding-retrieved `semantic.factPairs` are experimental technical evidence only, visible with exact original statements/context/pages and similarity in Technical details → AI coverage and the full PDF appendix. They are excluded from normalized Fix/Check tasks, headline counts, scores and the concise fix list; deterministic identical-wording numerical warnings keep their normal Check path. Empty results earn no positive credit. This presentation gate leaves numerical policy, models, thresholds and evaluation snapshots unchanged; see [the release decision](AI-NUMERICAL-CONSISTENCY.md#presentation-gate-after-fresh-synthetic-confirmation).

Numerical comparison now additionally vetoes recognized quarter/period differences, distinct opaque heading paths, rounded quantities and incompatible percentage-point dimensions. Whole grouped decimal tokens are validated before use, and repeated values suppress conflicts only within comparable clauses. Pair matching records bounded work and cap reasons; see [numerical policy and limits](AI-NUMERICAL-CONSISTENCY.md).

A short paragraph line immediately preceding a connector-led heading fragment can supply context only when safe physical boxes prove close, aligned, same-size lines. A heading is never excluded merely because it starts with a preposition. Safely located text in a disjoint column is not attached as that heading's body. Original tags, structure rules and acceptance are unchanged. Other title-candidate ownership and role ambiguities remain possible; topical similarity cannot validate roles or facts.
