import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { editorSearch } from '../../src/review/editor-search.js';
import { inspectConsistency } from '../../src/engine/consistency.js';

function page(number, text) {
  const blocks = [{ id: 0, key: 'p', role: 'P', text }];
  return { number, blocks, logicalBlocks: blocks };
}

for (const [file, hash] of Object.entries({
  'development.json': 'cb95106dd78ec348022420f640eae2c4440faa6ded1cdee9d2e51fcc9108d05f',
  'validation.json': 'c8e6427cb8c929908719aad8083110d18734bc1021a0b8a75fa30a911a119452',
  'holdout.json': '9f687a5ccc8fc5ad894fe96aac36a7c880dc4ed6c14847eb4470c270ef3f1e78',
})) {
  const bytes = await readFile(new URL(file, import.meta.url));
  if (createHash('sha256').update(bytes).digest('hex') !== hash) throw Error('Changed set: ' + file);
  const rows = JSON.parse(bytes).map(({ kind, claim, evidence }, index) => {
    const report = { metadata: { language: 'en' }, pages: [page(1, claim), page(2, evidence)] };
    const flags = inspectConsistency(report).items.filter(item => item.kind === 'same-fact');
    const result = editorSearch({ pages: report.pages.slice(1) }, claim);
    return { index, kind, automatic: flags.map(f => f.method), prompt: result.matches.find(p => p.contrast)?.contrast || null };
  });
  console.log(file, rows);
}
