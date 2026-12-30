# Model options for metadata comparison

Research notes recorded October 5, 2026. These options support title similarity and subject relevance screening; they do not validate PDF structure or prove metadata identity. App 0.4 ships two pinned choices, MiniLM English and Granite R2 multilingual. Browser WASM smoke tests verify integration; they are not quality or speed benchmarks. See [shipped configuration and limits](SEMANTIC.md).

## Shipped choices and remaining shortlist

For English and a small download, compare MiniLM with mxbai-xsmall. For multilingual documents, compare Granite R2, Bekko, and E5-small. Include EmbeddingGemma as a higher-capacity comparator if the download budget allows it.

The approximate decimal MB figures below were recorded from model-host artifact sizes during research. They include the selected model graph and tokenizer unless noted, exclude the Transformers.js and ONNX runtime plus smaller configuration files, and are not peak RAM measurements. Recheck the pinned revision before implementation. Browser exports and examples establish an available integration path, not verified performance on our devices.

| Candidate | Scope and context | Recorded browser assets | Role and source |
| --- | --- | --- | --- |
| all-MiniLM-L6-v2 | English; about 23M parameters; default 256 word pieces; 384 dimensions | Quantized ONNX available; package size to record for pinned revision | Shipped compact English option (~23.68 MB model/tokenizer, q8). [Original](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2), [JS export](https://huggingface.co/Xenova/all-MiniLM-L6-v2) |
| mxbai-embed-xsmall-v1 | English; 24.1M; 4,096 tokens; 384 dimensions | q8 model 24.4 MB + tokenizer 0.7 MB, about 25.2 MB total | First compact English challenger; Apache 2.0. [Card](https://huggingface.co/mixedbread-ai/mxbai-embed-xsmall-v1), [official JS example](https://huggingface.co/docs/transformers.js/v3.8.1/guides/webgpu) |
| Granite embedding 97M multilingual R2 | Released April 2026; about 97M; 32,768 tokens; 384 dimensions; 52 languages enhanced explicitly, broader pretraining coverage | q8 model 97.9 MB + tokenizer 25.3 MB, about 123.2 MB total | Shipped multilingual option (~123.16 MB model/tokenizer, q8); Apache 2.0. [Original](https://huggingface.co/ibm-granite/granite-embedding-97m-multilingual-r2), [JS export](https://huggingface.co/onnx-community/granite-embedding-97m-multilingual-r2-ONNX) |
| Bekko embedding v1 a8m | Released July 2026; 106M total, about 7.7M active parameters; 8,192 tokens; 384 dimensions | Recommended graph 130.1 MB + tokenizer 34.4 MB, about 164.5 MB total | Emerging CPU-oriented challenger; MIT. Active parameters do not describe download size. [Author card and browser examples](https://huggingface.co/hotchpotch/bekko-embedding-v1-a8m), [paper](https://arxiv.org/abs/2607.25180) |
| multilingual E5-small | Established 2023 baseline; about 118M; 512 tokens; 384 dimensions | q8 model 118.3 MB + tokenizer 17.1 MB, about 135.4 MB total | Multilingual control; MIT. [Original](https://huggingface.co/intfloat/multilingual-e5-small), [JS export](https://huggingface.co/Xenova/multilingual-e5-small) |
| EmbeddingGemma 300M | Released September 2025; about 300M; multilingual; 2,048 tokens; 768 dimensions | q4 graph and external weights about 197.2 MB, plus tokenizer | Higher-capacity comparator; Gemma terms. [Original](https://huggingface.co/google/embeddinggemma-300m), [JS export](https://huggingface.co/onnx-community/embeddinggemma-300m-ONNX) |

## Scouting update, 30 December 2026

**If model work resumes, evaluate Bekko a8m first.** It was faster than Granite R2 both with and without WebGPU, and its published file needs no conversion or hosting by us. The cost is a download about 41 MB larger. Nothing has been switched; Granite R2 remains the shipped choice.

Measured on one Apple M5 in headless Chrome with cached files. "Mix" is 40 synthetic texts, first pass. "One thread" matches what GitHub Pages allows today. Compare rows within this table only; the [backend experiment](experiments/INFERENCE-BACKENDS.md) used a different code path.

| Model and file | Model + tokenizer | Mix, one thread | Mix, WebGPU | Labelled separation | Translated titles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Granite R2 q8 (shipped) | 123.2 MB | 5.49 s | no gain | 0.86 | 38/40, margin 0.08 |
| Granite R2 q4 | 319.8 MB | not run | 0.36 s | 0.86 | 38/40, margin 0.07 |
| **Bekko a8m** | **164.5 MB** | **1.73 s** | **0.14 s** | 0.86 | 38/40, **margin 0.28** |
| Bekko a25m | 233.7 MB | 5.70 s | 0.33 s | 0.86 | 39/40, margin 0.32 |
| EmbeddingGemma 2 q4, text part | 206.2 MB | fails to load | 1.29 s | 0.83 | 39/40, margin 0.09 |

- **Labelled separation** is the chance that a supported case scores above a mismatched one, from the 12 of 18 cases that reach a model. It is too small to rank these models.
- **Translated titles** asks whether an English title's closest match in French, Spanish, Russian, Arabic and Chinese is its own translation. The 40 comparisons use eight hand-written titles with unreviewed translations. Margins depend on each model's score range, so they are a clue rather than a quality score.
- **Author-reported benchmarks** in the [Bekko card](https://huggingface.co/hotchpotch/bekko-embedding-v1-a8m) (MMTEB, ×100): similarity 71.6 for a8m against 65.6 for Granite R2; translation matching 73.1 against 44.2; retrieval 56.2 against 60.3. Similarity and translation are closer to our title checks; retrieval is closer to topic and passage checks. We have not reproduced these.

Why Bekko suits WebGPU: its recommended file compresses only the vocabulary table and keeps the calculation layers at full precision. Granite's q8 file gained nothing on WebGPU here.

| Also checked | Outcome |
| --- | --- |
| [EmbeddingGemma 2](https://huggingface.co/onnx-community/embeddinggemma-2-ONNX), September 2026, Apache 2.0 | One model for text and images, so it could in theory replace Granite and CLIP. The q4 vision part adds 109 MB. The q4 text file does not load on WebAssembly in the pinned runtime, so there is no same-file fallback. Watch. |
| [Granite 311M multilingual R2](https://huggingface.co/onnx-community/granite-embedding-311m-multilingual-r2-ONNX) | 312.6 MB at q8. Too large. |
| [F2LLM v2 80M](https://huggingface.co/codefuse-ai/F2LLM-v2-80M), [EmbeddingNandi 150M](https://huggingface.co/FrontiersMind/EmbeddingNandi-150M), [BitNet embedding 270M](https://huggingface.co/microsoft/bitnet-embedding-270m) | No browser-ready ONNX file in their repositories. |
| [Jina v5.1 omni nano](https://huggingface.co/jinaai/jina-embeddings-v5.1-omni-nano) | Non-commercial licence and no ONNX file in the repository. |

A follow-up [trial on public reports](../evaluation/embedding-trial/README.md) supports Bekko a8m: far better matching across the UN languages, similar results elsewhere, and 4 to 6 times faster on one thread.

Before switching to Bekko: set new thresholds (its scores have a different range), confirm its language list for the consent screen, check memory, and test a Windows laptop, Safari and Firefox. Pin revision `c721113d59a1d91b447450324f51c4b3332c924a`, mean pooling, no prefixes, `dtype: "fp32"`.

Reproduce with `SPIKE_OUT=evaluation/inference-backends/scout-results.json node evaluation/inference-backends/run.mjs '^scout'`.

## Configuration differences

- **MiniLM:** mean pooling and normalization; chunk passages to respect its short default context. English results do not establish multilingual suitability.
- **Granite R2:** CLS pooling; official examples use unprefixed input. Do not apply MiniLM mean pooling indiscriminately.
- **Bekko:** mean pooling and no query or document prefixes. The recommended graph quantizes vocabulary embeddings while retaining transformer layers at fp32. The author's JS example selects it with `dtype: "fp32"`; fully quantized alternatives are marked not recommended in the researched card.
- **E5:** prefixes are required. Use `query: ` on both titles for symmetric similarity; use `query: ` for metadata and `passage: ` for excerpts in retrieval. Its score distribution differs from MiniLM, so thresholds must be calibrated separately.
- **EmbeddingGemma:** use the task-specific similarity formatting described in its card. An [open issue at research time](https://github.com/huggingface/transformers.js/issues/1728) reported incorrect q4/q8 WebGPU embeddings on one Windows and Nvidia configuration. This is a reported configuration-specific problem, not established universal incompatibility. Recheck status and compare reference outputs before shipping.

Transformers.js supports browser CPU inference through WASM and optional WebGPU acceleration. Prefer a worker for model computation. [Official documentation](https://huggingface.co/docs/transformers.js/index)

Pin pooling, normalization, prefixes, precision, model revision, and tokenizer with evaluation results. Backend numeric differences can affect borderline scores; repeatability does not establish semantic correctness.

## Other models to watch

| Option | Reason to track or defer |
| --- | --- |
| [Jina embeddings v5 nano](https://huggingface.co/jinaai/jina-embeddings-v5-text-nano) and [small](https://huggingface.co/jinaai/jina-embeddings-v5-text-small) | February 2026; task-specific text matching is relevant. Nano is 239M and small 677M. CC-BY-NC-4.0 weight licensing and adapter/export complexity reduce convenience. An ONNX retrieval adapter is not automatically the text-matching model or a proven JS integration. |
| [Horizon multilingual-embedding-small](https://huggingface.co/Horizon-Labs/multilingual-embedding-small) | Created October 1, 2026; Apache 2.0; 141M; 512 tokens; browser example supplied. Recorded quantized graph about 269 MB. Very new and limited evaluation; monitor rather than prioritize. |
| [Harrier OSS 270M browser export](https://huggingface.co/onnx-community/harrier-oss-v1-270m-ONNX) | March 2026; MIT; instruction-sensitive comparator. Recorded q4 graph and weights about 206 MB plus roughly 20 MB tokenizer. Larger than the initial multilingual shortlist. |
| [paraphrase-multilingual-MiniLM-L12-v2](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2) | Symmetric multilingual baseline; about 118M, roughly 135 MB model and tokenizer package, default sentence-transformers limit 128 tokens. Not the same compact deployment class as English L6 MiniLM. |

## How to select a model

General retrieval and embedding benchmarks identify candidates. They do not establish sensitivity to wrong years, editions, organizations, or countries in similar titles. Neither a high similarity score nor a longer context window proves a metadata match.

Follow the [evaluation plan](PLAN.md#evaluation), keeping title identity separate from topical relevance. Compare rules alone, embeddings alone, and their combination. Select a default based on false acceptance, uncertainty, supported languages, and actual browser cost.

A compact reranker or generative model may be evaluated later for unresolved cases. No such model is selected. The first version should remain useful with deterministic checks alone.
