// Fixed synthetic pairs only. No models, downloads, or PDF extraction.
import { loadCases } from './inputs.mjs';
import { inspectConsistency } from '../../src/engine/consistency.js';

for (const { file, sha256, cases } of await loadCases()) {
  console.log(JSON.stringify({ file, sha256, ...evaluate(cases) }, null, 2));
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
