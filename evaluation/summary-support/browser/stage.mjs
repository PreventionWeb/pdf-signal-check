// Offline only. Use verified local assets and serve just the temporary directory.
import { readFile, mkdtemp, copyFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, basename } from 'node:path';
import { loadCases } from '../inputs.mjs';

const root = process.argv[2];
if (!root) throw Error('Provide the directory containing guard/ and nli/ files.');
const local = file => new URL(file, import.meta.url);
const dir = await mkdtemp(join(tmpdir(), 'summary-support-'));
const files = JSON.parse(await readFile(local('manifest.json')));
for (const { file, name, sha } of files) {
  const bytes = await readFile(join(root, name, basename(file)));
  if (createHash('sha256').update(bytes).digest('hex') !== sha) throw Error('Unexpected file ' + file);
  await mkdir(join(dir, name), { recursive: true });
  await writeFile(join(dir, name, basename(file)), bytes);
}
const inputs = process.argv.includes('--comparison') ? (await import('../comparison-inputs.mjs')).inputs : (await loadCases()).flatMap(({ file, cases }) => cases.map(({ id, evidence, claim }) =>
  ({ set: file.replace('.json', ''), id, evidence, claim })));
if (process.argv.includes('--controls')) {
  for (const item of JSON.parse(await readFile(local('controls.json')))) inputs.push({ ...item, set: 'controls' });
}
await writeFile(join(dir, 'inputs.json'), JSON.stringify(inputs));
const deps = '../../../node_modules/';
for (const file of ['index.html', 'run.mjs', 'manifest.json', deps + '@huggingface/tokenizers/dist/tokenizers.min.mjs',
  ...['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'].map(f => deps + 'onnxruntime-web/dist/' + f)]) {
  await copyFile(local(file), join(dir, basename(file)));
}
console.log(dir);
