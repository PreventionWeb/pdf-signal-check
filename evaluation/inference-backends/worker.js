import * as runtime from '@huggingface/transformers';
import { getSemanticModel } from '../../src/engine/models.js';
import { IMAGE_MODEL, judgeImage } from '../../src/engine/image-model.js';
import { EmbeddingRunner } from '../../src/runtime/embedding-runner.js';
import { WORKLOAD } from '../../src/calibration/workload.js';
import { evaluateDataset } from '../../src/evaluation/run.js';
import cases from '../cases.json';
import { mixedTexts } from './texts.js';
import titles from './translated-titles.json';

const time = async work => { const start = performance.now(); const value = await work(); return [performance.now() - start, value]; };
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
async function adapterInfo() {
  const adapter = await navigator.gpu?.requestAdapter(); if (!adapter) return null;
  const { vendor, architecture, description, isFallbackAdapter } = adapter.info;
  return { vendor, architecture, description, isFallbackAdapter, shaderF16: adapter.features.has('shader-f16') };
}
async function text(config) {
  const model = { ...getSemanticModel(config.model), device: config.device, dtype: config.dtype };
  const runner = new EmbeddingRunner(), embed = texts => runner.embed(texts, model);
  const load = await runner.ensure(model);
  const [firstMs] = await time(() => embed(WORKLOAD.texts));
  const runs = []; for (let i = 0; i < 3; i++) runs.push((await time(() => embed(WORKLOAD.texts)))[0]);
  if (config.quick) { await runner.dispose(); return { loadMs: load.loadAndInitMs, firstMs, fixedMedianMs: median(runs), fixedRunsMs: runs }; }
  // First pass meets new input shapes (as each real PDF does); the second shows the settled speed.
  const mixed = mixedTexts();
  const [mixedFirstMs, output] = await time(() => embed(mixed));
  const [mixedSecondMs] = await time(() => embed(mixed));
  const result = { loadMs: load.loadAndInitMs, assets: load.assets, firstMs, fixedMedianMs: median(runs), fixedRunsMs: runs, mixedTexts: mixed.length, mixedFirstMs, mixedSecondMs, vectors: output.vectors };
  if (config.evaluate) result.evaluation = (await evaluateDataset(cases.cases || cases, model, embed)).rows;
  await runner.dispose();
  return result;
}
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
/** Threshold-free comparison of candidate models: speed, labelled-case separation and cross-language title matching. */
async function scout(config) {
  const { id, revision, pooling, prefix = '', fileName } = config.scout;
  const [loadMs, extractor] = await time(() => runtime.pipeline('feature-extraction', id, { revision, device: config.device, dtype: config.dtype, ...(fileName ? { model_file_name: fileName } : {}) }));
  const embed = async texts => { const rows = []; for (let i = 0; i < texts.length; i += 4) rows.push(...(await extractor(texts.slice(i, i + 4).map(text => prefix + text), { pooling, normalize: true })).tolist()); return rows; };
  const [firstMs] = await time(() => embed(WORKLOAD.texts));
  const runs = []; for (let i = 0; i < 3; i++) runs.push((await time(() => embed(WORKLOAD.texts)))[0]);
  const mixed = mixedTexts(), [mixedFirstMs, vectors] = await time(() => embed(mixed)), [mixedSecondMs] = await time(() => embed(mixed));
  const { rows } = await evaluateDataset(cases, getSemanticModel('granite-r2'), embed);
  const scores = label => rows.filter(row => row.expected === label && row.score !== null).map(row => row.score);
  const support = scores('support'), mismatch = scores('mismatch');
  const wins = support.flatMap(a => mismatch.map(b => a > b ? 1 : a === b ? 0.5 : 0));
  const table = []; for (const row of titles.titles) table.push(await embed(row));
  // For each English title, is its own translation the closest of all titles in that language, and by how much?
  let correct = 0, total = 0; const margins = [];
  for (let language = 1; language < titles.languages.length; language++) for (let i = 0; i < table.length; i++) {
    const own = dot(table[i][0], table[i][language]), other = Math.max(...table.filter((_, j) => j !== i).map(row => dot(table[i][0], row[language])));
    total++; if (own > other) correct++; margins.push(own - other);
  }
  await extractor.dispose();
  return { loadMs, firstMs, fixedMedianMs: median(runs), mixedFirstMs, mixedSecondMs, dimensions: vectors[0].length, finite: vectors.flat().every(Number.isFinite),
    labelled: { support, mismatch, separation: wins.reduce((a, b) => a + b, 0) / wins.length }, translated: { correct, total, meanMargin: margins.reduce((a, b) => a + b, 0) / total } };
}
/** Embeds the local trial corpus for evaluation/embedding-trial, or times one report's real screening inputs. */
async function trial(config) {
  const { id, revision, pooling, prefix = '', prefixes = {} } = config.scout, input = await (await fetch('/trial.json')).json();
  const [loadMs, extractor] = await time(() => runtime.pipeline('feature-extraction', id, { revision, device: config.device, dtype: config.dtype }));
  const embed = async (texts, lead = prefix) => { const rows = []; for (let i = 0; i < texts.length; i += 4) rows.push(...(await extractor(texts.slice(i, i + 4).map(text => lead + text), { pooling, normalize: true })).tolist()); return rows; };
  await embed(WORKLOAD.texts);
  const result = { loadMs, workloads: [] };
  if (config.timing) for (const { file, texts } of input.workloads) result.workloads.push({ file, texts: texts.length, ms: (await time(() => embed(texts)))[0] });
  else { result.trialVectors = {}; for (const [role, texts] of Object.entries(input.roles)) result.trialVectors[role] = (await embed(texts, prefixes[role] ?? prefix)).map(row => row.map(value => Math.round(value * 1e5) / 1e5)); }
  await extractor.dispose();
  return result;
}
async function image(config) {
  const options = { revision: IMAGE_MODEL.revision };
  const processor = await runtime.AutoProcessor.from_pretrained(IMAGE_MODEL.id, options);
  const [loadMs, vision] = await time(() => runtime.CLIPVisionModelWithProjection.from_pretrained(IMAGE_MODEL.id, { ...options, device: config.device, dtype: config.dtype }));
  const blobs = await Promise.all(config.images.map(async url => (await fetch(url)).blob()));
  const vectors = [], runs = [];
  for (let pass = 0; pass < 3; pass++) for (const [index, blob] of blobs.entries()) {
    const [ms, vector] = await time(async () => { const raw = (await vision(await processor(await runtime.RawImage.fromBlob(blob)))).image_embeds.tolist()[0]; const norm = Math.hypot(...raw); return raw.map(value => value / norm); });
    runs.push(ms); if (!pass) vectors[index] = vector;
  }
  await vision.dispose();
  return { loadMs, firstMs: runs[0], perImageMedianMs: median(runs.slice(1)), vectors, verdicts: vectors.map(vector => judgeImage(vector)) };
}
self.onmessage = async ({ data: config }) => {
  const receipt = { crossOriginIsolated: self.crossOriginIsolated };
  try {
    receipt.adapter = await adapterInfo();
    runtime.env.allowLocalModels = false;
    if (config.threads) runtime.env.backends.onnx.wasm.numThreads = config.threads;
    Object.assign(receipt, await ({ image, scout, text, trial })[config.kind](config));
    receipt.threads = runtime.env.backends.onnx.wasm.numThreads;
    receipt.runtimeFiles = performance.getEntriesByType('resource').filter(entry => /ort-|onnx|\.wasm/.test(entry.name)).map(entry => ({ url: entry.name, bytes: entry.decodedBodySize }));
  } catch (error) { receipt.error = String(error?.message || error).slice(0, 1500); }
  self.postMessage(receipt);
};
