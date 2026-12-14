// Replays the frozen, paired synthetic material only. No model or network needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { inputs, examples } from './comparison-inputs.mjs';
import { inspectConsistency } from '../../src/engine/consistency.js';
const scores = JSON.parse(readFileSync(new URL('browser/results/combined.json',import.meta.url)));
assert.equal(createHash('sha256').update(JSON.stringify(inputs)).digest('hex'), scores.sha256);
const flags = {};
for (const name of ['guard', 'nli']) {
  const { labels, rows } = scores[name];
  assert.equal(labels[0], name === 'guard' ? 'UNSUPPORTED' : 'contradiction');
  assert.equal(rows.length, inputs.length);
  flags[name] = rows.map(({set,id,logits},i) => {
    assert.equal(set, inputs[i].set);
    assert.equal(id, inputs[i].id);
    assert.equal(logits.length, Object.keys(labels).length);
    assert.ok(logits.every(Number.isFinite));
    return logits.indexOf(Math.max(...logits)) === 0;
  });
}
const stats = {};
for (const [i,{set,id,claim,evidence}] of inputs.entries()) {
  const label = set === 'distractor' ? set : examples.find(x=>x.set===set && x.id===id).label;
  const group = stats[label] ??= { pairs:0, rules:0, guard:0, nli:0, both:0, added:0 };
  const pages = [claim,evidence].map((text,index) => {
    const blocks = [{id:0,key:'h',role:'H2',text:index?'Results':'Executive summary'},{id:1,key:'p',role:'P',text}];
    return {number:index+1,blocks,logicalBlocks:blocks};
  });
  const hit = inspectConsistency({pages,metadata:{language:'en'}}).items.some(item=>item.kind==='same-fact');
  const both = flags.guard[i] && flags.nli[i];
  group.pairs++;
  group.rules += Number(hit);
  group.guard += Number(flags.guard[i]);
  group.nli += Number(flags.nli[i]);
  group.both += Number(both);
  group.added += Number(!hit && both);
}
console.table(stats);
