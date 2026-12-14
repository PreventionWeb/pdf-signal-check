import { Tokenizer } from './tokenizers.min.mjs';
import * as ort from './ort.wasm.min.mjs';

ort.env.wasm.numThreads = 1;
const status = document.querySelector('#status');
const read = async url => {
  const res = await fetch(url);
  if (!res.ok) throw Error(url + ' unavailable');
  return res.json();
};
async function run(name) {
  const inputs = await read('./inputs.json');
  const files = (await read('./manifest.json')).filter(f => f.name === name);
  const started = performance.now();
  const load = path => read('./' + name + '/' + path + '.json');
  const config = await load('config');
  const tokenizer = new Tokenizer(await load('tokenizer'), await load('tokenizer_config'));
  const graph = files.find(f => f.file.endsWith('.onnx')).file.split('/').pop();
  const session = await ort.InferenceSession.create('./' + name + '/' + graph, { executionProviders: ['wasm'] });
  const result = { name, browser: navigator.userAgent, labels: config.id2label, inputs: session.inputNames,
    setupMs: performance.now() - started, rows: [] };
  try {
    for (const { set, id, evidence, claim } of inputs) {
      status.textContent = name + ' ' + id;
      const start = performance.now();
      const encoded = tokenizer.encode(evidence, { text_pair: claim, return_token_type_ids: true });
      const length = encoded.ids.length;
      if (length > 512 || length <= tokenizer.encode(evidence).ids.length) throw Error('Invalid pair length ' + id);
      const feeds = {};
      for (const key of session.inputNames) {
        const values = encoded[key === 'input_ids' ? 'ids' : key];
        feeds[key] = new ort.Tensor('int64', BigInt64Array.from(values, BigInt), [1, length]);
      }
      const outputs = await session.run(feeds);
      const logits = Array.from(outputs.logits.data);
      if (logits.length !== Object.keys(result.labels).length || !logits.every(Number.isFinite)) throw Error('Bad output');
      result.rows.push({ set, id, tokens: length, logits, ms: performance.now() - start });
      for (const t of [...Object.values(outputs), ...Object.values(feeds)]) t.dispose();
    }
  } finally { await session.release(); }
  return result;
}
const name = location.hash.slice(1);
if (['nli', 'guard'].includes(name)) {
  try {
    const result = await run(name);
    status.textContent = 'Done ' + result.rows.length;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], {type:'application/json'}));
    link.download = name + '.json';
    link.textContent = 'Save results';
    document.body.append(link);
  } catch (e) { status.textContent = String(e) + '\n' + e.stack; }
}
