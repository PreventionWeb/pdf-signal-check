// Fixed synthetic pairs only. No models, downloads, or PDF extraction.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { loadCases } from './inputs.mjs';
import { inspectConsistency } from '../../src/engine/consistency.js';

for (const { file, sha256, cases } of await loadCases()) {
  console.log(JSON.stringify({ file, sha256, ...evaluate(cases) }, null, 2));
}

// Keep later rule checks out of the frozen input set for the model benchmark.
for (const [file, hash] of Object.entries({
  'editor-pairs.json': '342a44f8e02e4bf8bd20c534e4be765197a26f2ddf6570727a064096224c9415',
  'editor-confirm.json': '4614d16695dd097a17a5b5b53af7e1041aab12acaca28bdf05a4df7c4c999135',
  'editor-final.json': '384094330d6b6cb0bad804adb1069f751302d33be7180a89b5572b91ca84b0eb',
  'paraphrases.json': '5e7e1f94154c9d4f738365b6e569b3c1c1a0fd5c1d808c200bb5a3e34f1f769e',
  'paraphrase-validation.json': 'd41b350f3dbbf7efe7af99051c17ca88a6cc4b249af7c3505445dd260d1c9902',
})) {
  const bytes = await readFile(new URL(file, import.meta.url));
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (sha256 !== hash) throw Error('Editor pairs changed');
  console.log(JSON.stringify({ file, sha256, ...evaluate(JSON.parse(bytes)) }, null, 2));
}

function evaluate(cases) {
  const rows = cases.map(({ id, evidence, claim, label }) => {
    const pages = [claim, evidence].map((text, i) => {
      const blocks = [
        { id: 0, key: 'h', role: 'H2', text: i ? 'Results' : 'Executive summary' },
        { id: 1, key: 'p', role: 'P', text },
      ];
      return { number: i + 1, blocks, logicalBlocks: blocks };
    });
    const result = inspectConsistency({ pages, metadata: { language: 'en' } });
    const flags = result.items.filter(item => item.kind === 'same-fact').map(item => item.method);
    return { id, label, flags };
  });
  const totals = {};
  for (const { label, flags } of rows) {
    const group = totals[label] ??= { pairs: 0, flagged: 0 };
    group.pairs++;
    if (flags.length) group.flagged++;
  }
  return { totals, rows };
}
