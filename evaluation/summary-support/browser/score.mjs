// Recompute the decision table without a model, browser, or network connection.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCases } from '../inputs.mjs';

const read = async file => JSON.parse(await readFile(new URL(file, import.meta.url)));
const sets = await loadCases();
const inputs = sets.flatMap(({ file, cases }) => cases.map(({ id, label }) => ({ set: file.replace('.json', ''), id, label })));
const controls = await read('controls.json');
const classes = { guard: ['UNSUPPORTED', 'SUPPORTED'], nli: ['contradiction', 'entailment', 'neutral'] };
const flags = {};
const manifest = await read('manifest.json');
for (const [name, labels] of Object.entries(classes)) {
  const first = await read('results/' + name + '.json');
  const repeat = await read('results/' + name + '-repeat.json');
  const predict = row => labels[row.logits.indexOf(Math.max(...row.logits))];
  for (const [result, expected] of [[first, inputs], [repeat, [...inputs, ...controls.map(c => ({ ...c, set: 'controls' }))]]]) {
    assert.equal(result.name, name);
    assert.deepEqual(Object.values(result.labels), labels);
    assert.equal(result.rows.length, expected.length);
    result.rows.forEach(({ set, id, tokens, logits, ms }, i) => {
      assert.equal(set, expected[i].set);
      assert.equal(id, expected[i].id);
      assert.ok(tokens > 0 && tokens <= 512 && ms > 0);
      assert.equal(logits.length, labels.length);
      assert.ok(logits.every(Number.isFinite));
    });
  }
  first.rows.forEach((row, i) => {
    assert.deepEqual(row.logits, repeat.rows[i].logits);
    assert.equal(row.tokens, repeat.rows[i].tokens);
  });
  const controlHits = repeat.rows.slice(inputs.length).filter(row => predict(row) === labels[row.id.startsWith('p') ? 1 : 0]).length;
  flags[name] = first.rows.map(row => predict(row) === labels[0]);
  const times = first.rows.map(r => r.ms).sort((a,b) => a-b);
  const bytes = manifest.filter(f => f.name === name).reduce((sum, f) => sum + f.size, 0);
  console.log(name, { bytes, controlHits, setupMs: first.setupMs, medianMs: (times[times.length / 2 - 1] + times[times.length / 2]) / 2,
    totalMs: times.reduce((a,b) => a+b, 0), maxTokens: Math.max(...first.rows.map(r => r.tokens)) });
}
const counts = {};
const agreement = [];
inputs.forEach(({ id, label }, i) => {
  const row = counts[label] ??= { pairs: 0, guard: 0, nli: 0, both: 0 };
  row.pairs++;
  for (const name of Object.keys(flags)) if (flags[name][i]) row[name]++;
  if (flags.guard[i] && flags.nli[i]) {
    row.both++;
    agreement.push(id);
  }
});
console.table(counts);
console.log('Joint flags in review order', agreement.join(', '));
