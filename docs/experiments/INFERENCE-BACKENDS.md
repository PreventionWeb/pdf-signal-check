# Experiment: faster on-device AI with WebGPU and multiple threads

Status: measured spike, 30 December 2026. **No application behavior changed.** The harness is in `evaluation/inference-backends`; raw receipts are in its `results.json`.

**Parked.** We are not shipping this now. A later [model scouting round](../MODEL-OPTIONS.md#scouting-update-30-december-2026) found that Bekko a8m is faster on both WebGPU and WebAssembly and needs no custom file. If this work resumes, start there instead of hosting the compact Granite file. The fallback, self-check and fresh-worker lessons below still apply to any model.

## Findings

1. **WebGPU is the larger gain, but only with a different model file.** The q8 file shipped today is no faster on WebGPU. A 4-bit Granite file ran a 40-text mix in about 0.55 s instead of about 10 s.
2. **The ready-made 4-bit file is too large (294 MB), but shrinks to 87.8 MB.** About 276 MB of it is an uncompressed token table. Storing that table as int8 kept the WebGPU speed and moved scores no further from today's than the 294 MB file did. Today's file is 97.9 MB.
3. **Threads make today's model about 2.5–3 times faster with identical results.** They need cross-origin isolation headers, which GitHub Pages does not send. A small service worker can add them.
4. **Switching model files changes similarity scores.** Thresholds must be re-evaluated before a 4-bit file ships.

## Measurements

Apple M5, 10 cores, headless Chrome 159, production bundle, one fresh browser per row, model files already cached. "Fixed" is the app's four-text speed test (median of three). "Mix" is 40 synthetic texts, first pass.

| Granite R2 | File | Model load | Fixed | Mix |
| --- | ---: | ---: | ---: | ---: |
| WASM q8, 1 thread (today) | 97.9 MB | 1.4 s | 1,713 ms | 9,983 ms |
| WASM q8, 4 threads | 97.9 MB | 1.6 s | 683 ms | 3,318 ms |
| WASM q8, 8 threads | 97.9 MB | 1.5 s | 434 ms | 2,070 ms |
| WebGPU q8 | 97.9 MB | 1.6 s | 1,932 ms | 9,626 ms |
| WebGPU q4 | 294.5 MB | 2.1 s | 81 ms | 533 ms |
| WebGPU fp32 | 390.0 MB | 1.9 s | 71 ms | 482 ms |
| **WebGPU q4, int8 token table** | **87.8 MB** | 1.7 s | **80 ms** | **558 ms** |
| WASM q4, int8 token table, 4 threads | 87.8 MB | 1.8 s | 702 ms | 3,540 ms |
| WebGPU fp16 and q4f16 | 195.2 / 154.5 MB | fails | – | – |

An earlier, partly contaminated run measured the one-thread baseline at 1,245 ms fixed and 8,078 ms mix, so treat ratios as approximate. The published Granite fp16 and q4f16 files fail to load in the pinned ONNX Runtime with a type error in the graph.

| Other models | File | Time |
| --- | ---: | ---: |
| MiniLM WASM q8, 1 / 4 threads | 23.0 MB | 3,900 / 1,267 ms mix |
| MiniLM WebGPU fp16 | 45.3 MB | 154 ms mix |
| CLIP image half WASM q8, 1 / 4 threads | 89.1 MB | 245 / 113 ms per image |
| CLIP image half WebGPU q8 | 89.1 MB | 318 ms per image |
| CLIP image half WebGPU q4f16 | 53.3 MB | 30 ms per image |

## Result agreement

- **Threads:** no difference in vectors or in the 18 labelled cases.
- **Granite 4-bit, original or shrunk:** pairwise similarity moved by 0.022 on average and 0.071 at most. Two of 18 labelled cases changed, `translated-heldout` and `keyword-0`, both from uncertain to the labelled answer. Full-precision fp32 made the same two changes, which suggests the q8 file is the outlier. Eighteen cases, some settled by rules without inference, cannot establish accuracy.
- **CLIP q4f16:** similarity moved by up to 0.099. None of the eight illustration verdicts changed; this is not an image-accuracy test.

## Isolation

- The production app under `/pdf-signal-check/` with `COOP: same-origin` and `COEP: require-corp` loaded its styles, logos and samples, downloaded the model, and gave the same visible outcome for the well-prepared sample as the normal build.
- ONNX Runtime then chooses up to four threads by itself; no app code change was needed.
- The service-worker route reached four threads and 643 ms fixed in the harness page only. It has not been tried in the app. It needs one reload on the first visit and adds a component that can serve stale or broken pages if written badly.

## Limits

- One fast Apple machine. Office laptops with integrated graphics, phones, Windows drivers, Safari and Firefox are untested. WebGPU gains may be much smaller there.
- A reported Windows/Nvidia problem produced wrong WebGPU embeddings with another model ([model options](../MODEL-OPTIONS.md)).
- Memory, battery use and real long reports were not measured. Synthetic English text only.

## Recommendation at the time of the spike

Superseded by the note at the top. Pursue WebGPU with the shrunk 4-bit Granite file, using WASM as the fallback. Skip the service worker for now: WebGPU gives more, without a reload or a new caching risk. Revisit threads if hosting that can send headers becomes available, or if many users lack WebGPU.

Before shipping:

1. Decide where to host the 87.8 MB file. It is a modified copy, so it needs a pinned revision, a licence notice and a named owner.
2. Re-run evaluation and re-tune thresholds on the 4-bit file. Use the same file for WebGPU and WASM so results do not depend on the device's precision.
3. Apply the prototype lessons below.
4. Test at least one Windows integrated-graphics laptop, Safari and Firefox.

## Prototype lessons

An opt-in prototype was built and tested, then left out of the app. It is on the maintainer's local `experiment/webgpu-prototype` branch. In the production build it ran the speed test at about 83 ms on WebGPU and completed a single-PDF review and a two-file batch. These points apply to any model:

- **Fall back in a fresh worker.** Transformers.js 4.3.2 chains session start-up within a worker, so one failed WebGPU session blocks every later session there, including WebAssembly. A simulated driver failure exposed this; unit tests with fakes had missed it. A nested worker fixed it, and cancellation still ends it.
- **Fall back to the same model file**, so results do not depend on the device and no model is silently substituted.
- **Self-check before use.** Compare a few known texts with stored vectors, and fall back if they disagree.
- **Treat a software-only graphics adapter as unavailable**, and do not mistake a download failure for a graphics failure.
- **Keep consent, saved settings and speed results separate** for a different model file, and record the device that actually ran.
- **Still unsolved:** a graphics chip that works but is slower than the main processor, and one that hangs.

## Reproduce

```sh
node evaluation/inference-backends/run.mjs                 # all rows including scouted models; several minutes and over 2 GB of downloads
node evaluation/inference-backends/run.mjs 'minilm|clip'   # a subset; replaces results.json unless SPIKE_OUT is set
```

For the shrunk file, download the pinned `model_q4.onnx`, run `shrink-embeddings.py` as its first line describes, and pass the output as `SMALL_GRANITE=/path/to/file`. Rows run one at a time because parallel runs would distort timings.
