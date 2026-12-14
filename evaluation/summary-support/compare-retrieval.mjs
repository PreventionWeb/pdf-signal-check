import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { examples } from './comparison-inputs.mjs';
import { findClaimEvidence } from '../../src/review/claim-evidence.js';
import { findRelatedPassages } from '../../src/review/summary-evidence.js';

const page = (text, number) => ({ number, blocks: [{ text, role:'P', id:0, key:'body' }] });
const bytes = readFileSync(new URL('evidence-check.json', import.meta.url));
if (createHash('sha256').update(bytes).digest('hex') !== '3c751a6ff434c3a75ac5d4930669853d158981622019e8aa5fd0066ba8d304cc') throw Error('Validation cases changed');
for (const cases of [examples.filter(x=>!x.distractor), examples.filter(x=>x.distractor), JSON.parse(bytes)]) {
  const fresh = !!cases[0].distractor;
  const pages = cases.flatMap(({ evidence,distractor },i) => fresh
    ? (i % 2 ? [evidence,distractor] : [distractor,evidence]) : [evidence]).map((text,i) => page(text,i+2));
  for (const method of ['literal','related']) {
    const ranks = cases.map(({claim,evidence}) => {
      const result = method === 'literal' ? findClaimEvidence({pages},claim) : findRelatedPassages({pages},claim);
      return result.matches.findIndex(m => m.text === evidence);
    });
    console.log({fresh,method,total:ranks.length,first:ranks.filter(r=>r===0).length,topFour:ranks.filter(r=>r>=0).length});
  }
}
