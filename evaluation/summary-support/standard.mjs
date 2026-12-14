// Fixed synthetic pairs only. No models, downloads, or PDF extraction.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { inspectConsistency } from '../../src/engine/consistency.js';

const files = {
  'cases.json': '57084ce7b6f89ca6206bae61a1274ab9363560ad6e84f37ac87723dc271992d6',
  'rates.json': 'ed3bed34a9dc55abc0d2b18b4461c98ca809fa7a249940f4ed33ac3b787084bb',
};
for (const [file, expected] of Object.entries(files)) {
  const bytes = await readFile(new URL(file, import.meta.url));
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (sha256 !== expected) throw Error('Case set changed');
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
