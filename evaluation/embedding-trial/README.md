# Embedding model trial on public reports

30 December 2026. Compares the shipped Granite R2 with Bekko a8m and EmbeddingGemma 2. Bekko a25m is included as the larger Bekko option. Nothing in the app has changed.

**Bekko a8m is the better replacement candidate.** It was at least level with Granite on every quality measure here, far better across languages, and 4 to 6 times faster on one thread. Its download is about 41 MB larger. EmbeddingGemma 2 scored slightly higher in places, but needs WebGPU just to match Bekko's speed without it.

| Measure | Granite R2 (shipped) | Bekko a8m | Bekko a25m | EmbeddingGemma 2 |
| --- | ---: | ---: | ---: | ---: |
| Sendai paragraphs matched across languages (of 250) | 186 | **239** | 243 | 247 |
| Own section ranked first for a heading (of 160) | 77 | **88** | 95 | 98 |
| Heading separation (0.5 is chance) | 0.76 | **0.78** | 0.78 | 0.79 |
| Claims: right passage in first four results (of 16) | 11 | **11** | 14 | 14 |
| Real evidence scored above a lookalike (of 22) | 2 | **4** | 3 | 8 |
| AI step for a 23-page report, one thread | 17.3 s | **3.1 s** | 11.9 s | does not load |
| AI step for a 72-page report, one thread | 11.9 s | **3.1 s** | 8.5 s | does not load |
| The same two reports on WebGPU | no gain expected | **0.3 / 0.5 s** | 0.7 / 0.7 s | 3.0 / 2.6 s |
| Model + tokenizer download | 123.2 MB | **164.5 MB** | 233.7 MB | 206.2 MB |

With a cut-off aiming for 5% false alarms, every model caught few misplaced headings. Granite caught 6%, a8m 8%, a25m 6% and EmbeddingGemma 12%, the last with more false alarms (7%).

## What this says about the product

- **Languages are the clearest gain.** Granite matched 26 of 50 Russian paragraphs, 34 Chinese and 35 Arabic. Bekko a8m matched 49, 49 and 48. The app rarely compares text in two languages, so this suggests better language coverage; it does not measure a current check.
- **The heading check is weak with every model.** Sections in one report share vocabulary, so similarity alone rarely shows that a heading is misplaced. The app also requires a better match nearby, which this trial does not include. A new model will not fix this.
- **No model can judge truth.** The lookalikes copy a claim's wording but change its place, date or scope. All four models usually preferred the lookalike. Keep these results advisory.

## Method

- **Headings:** 160 heading and body pairs extracted by the app's engine from nine tagged reports in six languages. Each heading is compared with every body in the same report. The cut-off is chosen on other reports; six translations of one EU strategy count as one report.
- **Sendai:** 50 numbered paragraphs, first 400 characters, English against French, Spanish, Russian, Arabic and Chinese. The correct answer is the paragraph with the same number. Arabic presentation forms were normalised first; the app may see the raw forms.
- **Claims:** the supported claims from [public reports](../public-reports/README.md) against 600-character passages. A hit needs the reference page and number. The mortality brief could not be downloaded, so 16 of 20 claims were used.
- **Lookalikes:** 22 synthetic sets from [summary support](../summary-support/README.md), written to be deceptive.
- **Speed:** the actual texts the app would prepare for two reports, with the model already loaded. One thread matches GitHub Pages. Apple M5, headless Chrome 159.

EmbeddingGemma used its documented search prefixes; the others need none.

## Limits

One fast machine. Six of the nine heading reports are translations of the same document, so their results are not independent. Differences of a few headings or claims are not meaningful. All data has a disaster, climate or environment theme. Memory, thresholds, Windows, Safari and Firefox were not tested.

## Sources

Report text stays outside the repository. First 16 characters of each SHA-256:

- EU adaptation strategy COM(2021) 82, `https://eur-lex.europa.eu/legal-content/<LANG>/TXT/PDF/?uri=CELEX:52021DC0082`: EN `05acc346683f518c`, FR `0d4402295347a02c`, ES `a48ec7caede28db5`, DE `a3545819296110dc`, PT `2dc51707a9156c5f`, IT `1c61642aff79979e`. Save as `tagged/eu-adapt-<LANG>.pdf`.
- [NHC Hurricane Idalia](https://www.nhc.noaa.gov/data/tcr/AL102023_Idalia.pdf) `d05033440d803f86`, saved as `tagged/nhc-idalia.pdf`.
- [Sendai Framework](https://www.unisdr.org/we/inform/publications/43291): en `8a2875d4b6d50a8f`, fr `ce54546cf1ee2f5f`, es `cf2b1759d7470995`, ru `65bcf43d6f61dcab`, ar `dbb86829e5e58eab`, zh `e2c0bc9c7feca9a0`. Save as `sendai/<lang>.pdf`.
- Public reports 1, 4, 7 and 9 as `public/<id>.pdf`; checksums are in [cases.json](../public-reports/cases.json).

## Reproduce

Needs Chrome and `pdftotext`. Downloads about 700 MB of public models.

```sh
python3 -I evaluation/embedding-trial/sendai.py CORPUS/sendai CORPUS/sendai.json
node evaluation/embedding-trial/prepare.mjs CORPUS CORPUS/input.json
TRIAL_INPUT=CORPUS/input.json SPIKE_OUT=evaluation/embedding-trial/results.json \
  node evaluation/inference-backends/run.mjs '^trial'
```
