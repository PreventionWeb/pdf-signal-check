// Retrieval only. Each evidence text gets one synthetic page. Neither labels nor
// rationales enter the search and no models or PDF extraction are involved.
import { readFileSync } from 'node:fs';
import { findClaimEvidence } from '../../src/review/claim-evidence.js';

const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const sets = { general: read('cases.json'), rates: read('rates.json') };
const all = Object.values(sets).flat();
const pages = all.map(({ evidence }, i) => ({ number: i + 1, blocks: [{ id: 0, text: evidence }] }));
for (const [name, cases] of Object.entries(sets)) {
  const ranks = cases.map(item => findClaimEvidence({ pages }, item.claim).matches
    .findIndex(match => match.text === item.evidence));
  console.log(name, {
    total: cases.length, first: ranks.filter(i => i === 0).length,
    topFour: ranks.filter(i => i >= 0).length, missed: cases.filter((_, i) => ranks[i] < 0).map(item => item.id),
  });
}
