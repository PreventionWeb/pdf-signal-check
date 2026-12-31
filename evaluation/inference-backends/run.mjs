// Developer-only: node evaluation/inference-backends/run.mjs [name-filter]. Downloads pinned public models into a temporary Chrome profile.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { copyFile, mkdtemp, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { tmpdir, cpus } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { getSemanticModel } from '../../src/engine/models.js';
import { roles, score } from '../embedding-trial/score.mjs';
import { IMAGE_MODEL } from '../../src/engine/image-model.js';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const work = process.env.SPIKE_DIR || await mkdtemp(path.join(tmpdir(), 'inference-spike-'));
const out = path.join(work, 'site'), profile = path.join(work, 'profile');
await build({ root, configFile: false, base: './', logLevel: 'error', worker: { format: 'es' }, build: { outDir: out, emptyOutDir: true, rollupOptions: { input: path.join(here, 'index.html') } } });
await writeFile(path.join(out, 'isolate-sw.js'), await readFile(path.join(here, 'isolate-sw.js')));
if (process.env.SMALL_GRANITE) await copyFile(process.env.SMALL_GRANITE, path.join(out, 'small-granite.onnx'));
if (process.env.TRIAL_INPUT) { const input = JSON.parse(await readFile(process.env.TRIAL_INPUT, 'utf8')); await writeFile(path.join(out, 'trial.json'), JSON.stringify({ roles: input.texts ? { all: input.texts } : roles(input), workloads: input.workloads })); }
const images = (await readdir(path.join(root, 'public/story/images'))).filter(file => /\.(webp|png)$/.test(file)).slice(0, 8).map(file => `/story/images/${file}`);

const text = (model, device, dtype, extra = {}) => ({ name: `${model}/${device}/${dtype}${extra.threads ? `/${extra.threads}t` : ''}${extra.tag || ''}`, kind: 'text', model, device, dtype, evaluate: true, ...extra });
const image = (device, dtype, extra = {}) => ({ name: `clip/${device}/${dtype}${extra.threads ? `/${extra.threads}t` : ''}`, kind: 'image', device, dtype, images, ...extra });
// Candidate models from the December 2026 scouting round (docs/MODEL-OPTIONS.md). Run with the filter "^scout".
const SCOUTS = {
  granite: { id: 'onnx-community/granite-embedding-97m-multilingual-r2-ONNX', revision: '536a9f241cb3f02a9c5995a1e708c784bd274859', pooling: 'cls' },
  'bekko-a8m': { id: 'hotchpotch/bekko-embedding-v1-a8m', revision: 'c721113d59a1d91b447450324f51c4b3332c924a', pooling: 'mean' },
  'bekko-a25m': { id: 'hotchpotch/bekko-embedding-v1-a25m', revision: '44f0b8af0f487acd0ccf1a7cb7ae7a29a6dfc09c', pooling: 'mean' },
  'embeddinggemma-2': { id: 'onnx-community/embeddinggemma-2-ONNX', revision: 'daa72c51243991dfcaf9f9137d2c573d8f7790c0', pooling: 'mean', prefix: 'task: sentence similarity | query: ', prefixes: { query: 'task: search result | query: ', document: 'title: none | text: ' }, external: true },
};
const scout = (model, device, dtype, extra = {}) => ({ name: `scout/${model}/${device}/${dtype}`, kind: 'scout', scout: SCOUTS[model], device, dtype, ...extra });
const trial = (model, device, dtype, extra = {}) => ({ name: `trial/${model}/${device}/${dtype}${extra.timing ? '/timing' : ''}`, kind: 'trial', scout: SCOUTS[model], device, dtype, ...extra });
// Runs only with TRIAL_INPUT, the output of evaluation/embedding-trial/prepare.mjs. Threads do not change q8 vectors, so quality rows may use them.
const TRIALS = process.env.TRIAL_INPUT ? [
  trial('granite', 'wasm', 'q8', { threads: 8, isolate: true }), ...['bekko-a8m', 'bekko-a25m'].map(model => trial(model, 'webgpu', 'fp32')), trial('embeddinggemma-2', 'webgpu', 'q4'),
  trial('granite', 'wasm', 'q8', { threads: 1, timing: true }), ...['bekko-a8m', 'bekko-a25m'].flatMap(model => [trial(model, 'wasm', 'fp32', { threads: 1, timing: true }), trial(model, 'webgpu', 'fp32', { timing: true })]), trial('embeddinggemma-2', 'webgpu', 'q4', { timing: true }),
] : [];
const CONFIGS = [
  ...TRIALS,
  // Cut-off placement (evaluation/bekko-thresholds): the shipped WASM precision of both models; vectors are written beside SPIKE_OUT.
  ...(process.env.TRIAL_INPUT ? [['granite', 'q8'], ['bekko-a8m', 'fp32']].map(([model, dtype]) => ({ ...trial(model, 'wasm', dtype, { threads: 6, isolate: true }), name: `cutoffs/${model}` })) : []),
  scout('granite', 'wasm', 'q8', { threads: 1 }), scout('granite', 'webgpu', 'q4'),
  ...['bekko-a8m', 'bekko-a25m'].flatMap(model => [scout(model, 'wasm', 'fp32', { threads: 1 }), scout(model, 'webgpu', 'fp32')]),
  scout('embeddinggemma-2', 'wasm', 'q4', { threads: 1 }), scout('embeddinggemma-2', 'webgpu', 'q4'),
  text('granite-r2', 'wasm', 'q8', { threads: 1 }),
  ...[4, 8].map(threads => text('granite-r2', 'wasm', 'q8', { threads, isolate: true })),
  text('granite-r2', 'wasm', 'q8', { isolate: true, quick: true, tag: '/auto-threads' }),
  ...['q8', 'fp16', 'q4f16', 'q4', 'fp32'].map(dtype => text('granite-r2', 'webgpu', dtype)),
  // Optional output of shrink-embeddings.py, served through the otherwise unused int8 cache key.
  ...(process.env.SMALL_GRANITE ? [text('granite-r2', 'webgpu', 'int8', { tag: ' (4-bit weights, int8 token table)' }), text('granite-r2', 'wasm', 'int8', { threads: 4, isolate: true, tag: ' (4-bit weights, int8 token table)' })] : []),
  text('minilm', 'wasm', 'q8', { threads: 1 }), text('minilm', 'wasm', 'q8', { threads: 4, isolate: true }),
  ...['q8', 'fp16'].map(dtype => text('minilm', 'webgpu', dtype)),
  image('wasm', 'q8', { threads: 1 }), image('wasm', 'q8', { threads: 4, isolate: true }),
  ...['q8', 'fp16', 'q4f16'].map(dtype => image('webgpu', dtype)),
  text('granite-r2', 'wasm', 'q8', { serviceWorker: true, quick: true, tag: '/service-worker' }),
].filter(config => !process.argv[2] || new RegExp(process.argv[2]).test(config.name));

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json' };
let isolate = false, deliver = null;
const server = createServer(async (request, response) => {
  if (request.method === 'POST' && request.url === '/result') {
    let body = ''; for await (const chunk of request) body += chunk;
    response.end(); deliver?.(JSON.parse(body)); return;
  }
  const file = path.normalize(path.join(out, decodeURIComponent(new URL(request.url, 'http://x').pathname)));
  if (!file.startsWith(out + path.sep)) { response.writeHead(403).end(); return; }
  try {
    const data = await readFile(file);
    response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store',
      ...(isolate ? { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' } : {}) }).end(data);
  } catch { response.writeHead(404).end(); }
});
await new Promise(done => server.listen(4199, '127.0.0.1', done));

async function once(config) {
  isolate = !!config.isolate;
  const url = `http://127.0.0.1:4199/evaluation/inference-backends/index.html?config=${encodeURIComponent(JSON.stringify(config))}`;
  const chrome = spawn(CHROME, ['--headless=new', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', ...(config.flags || []), url], { stdio: 'ignore' });
  let timer;
  const result = await Promise.race([new Promise(resolve => { deliver = resolve; }), new Promise(resolve => { timer = setTimeout(() => resolve({ error: 'timed out' }), config.prefetch ? 480_000 : config.kind === 'trial' ? 240_000 : 90_000); })]);
  clearTimeout(timer); deliver = null;
  const closed = new Promise(resolve => chrome.once('exit', resolve)); chrome.kill(); await closed;
  return result;
}
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const SUFFIX = { q8: '_quantized', fp16: '_fp16', q4f16: '_q4f16', q4: '_q4', fp32: '', int8: '_int8' };
const files = [...new Set(CONFIGS.flatMap(config => {
  if (config.scout) { const base = `https://huggingface.co/${config.scout.id}/resolve/${config.scout.revision}`, graph = `${base}/onnx/model${SUFFIX[config.dtype]}.onnx`; return [graph, `${base}/tokenizer.json`, ...(config.scout.external ? [`${graph}_data`] : [])]; }
  const model = config.kind === 'image' ? IMAGE_MODEL : getSemanticModel(config.model);
  return `https://huggingface.co/${model.id}/resolve/${model.revision}/onnx/${config.kind === 'image' ? 'vision_model' : 'model'}${SUFFIX[config.dtype]}.onnx`; }))];
console.log(JSON.stringify(await once({ prefetch: files, local: { '_int8.onnx': '/small-granite.onnx' } })));
if (process.env.PREFETCH_ONLY) { server.close(); process.exit(0); }
const baselines = {}, rows = [];
for (const config of CONFIGS) {
  const group = config.kind === 'image' ? 'clip' : config.model;
  const result = await once(config);
  const { vectors, evaluation, trialVectors, ...rest } = result;
  if (trialVectors?.all) await writeFile(`${process.env.SPIKE_OUT}.${config.name.split('/')[1]}.json`, JSON.stringify(trialVectors.all));
  else if (trialVectors) rest.scores = score(JSON.parse(await readFile(process.env.TRIAL_INPUT, 'utf8')), trialVectors);
  const row = { name: config.name, config: { ...config, images: undefined }, ...rest };
  if (vectors) {
    baselines[group] ||= { name: config.name, vectors, evaluation, verdicts: result.verdicts };
    const base = baselines[group], similarity = vectors.map((vector, i) => dot(vector, base.vectors[i]));
    // Screening uses similarity between texts, so drift in pairwise scores matters more than drift in raw vectors.
    let maxPairDrift = 0; const drifts = [];
    for (let i = 0; i < vectors.length; i++) for (let j = i + 1; j < vectors.length; j++) { const drift = Math.abs(dot(vectors[i], vectors[j]) - dot(base.vectors[i], base.vectors[j])); drifts.push(drift); maxPairDrift = Math.max(maxPairDrift, drift); }
    row.agreement = { baseline: base.name, minCosine: Math.min(...similarity), meanCosine: similarity.reduce((a, b) => a + b, 0) / similarity.length, maxPairDrift, meanPairDrift: drifts.reduce((a, b) => a + b, 0) / drifts.length };
    if (evaluation) { row.evaluation = evaluation.map(({ id, expected, outcome, score }) => ({ id, expected, outcome, score })); row.outcomeChanges = evaluation.filter((item, i) => item.outcome !== base.evaluation[i].outcome).map(item => ({ id: item.id, expected: item.expected, from: base.evaluation.find(other => other.id === item.id).outcome, to: item.outcome })); }
    if (result.verdicts) row.verdictChanges = result.verdicts.filter((item, i) => item.verdict !== base.verdicts[i].verdict).length;
  }
  rows.push(row);
  console.log(JSON.stringify({ name: row.name, error: row.error, isolated: row.crossOriginIsolated, threads: row.threads, load: row.loadMs, first: row.firstMs, fixed: row.fixedMedianMs, mixed1: row.mixedFirstMs, mixed2: row.mixedSecondMs, perImage: row.perImageMedianMs, dims: row.dimensions, workloads: row.workloads, scores: row.scores && { ...row.scores, headings: { ...row.scores.headings, byDocument: undefined } }, separation: row.labelled?.separation, translated: row.translated, gap: row.page?.longestGapMs, agreement: row.agreement, evalCases: row.evaluation?.length, changes: row.outcomeChanges, verdictChanges: row.verdictChanges }));
}
server.close();
const target = process.env.SPIKE_OUT || path.join(here, 'results.json');
await writeFile(target, JSON.stringify({ observedAt: new Date().toISOString(), machine: { cpu: cpus()[0].model, cores: cpus().length }, note: 'One machine, public synthetic inputs. Timings are observations, not device promises; agreement is not accuracy.', rows }, null, 1) + '\n');
if (!process.env.SPIKE_DIR) await rm(work, { recursive: true, force: true });
