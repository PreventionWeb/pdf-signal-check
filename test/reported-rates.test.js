import { expect, it } from 'vitest';
import { factCandidates, standardFactSelection } from '../src/engine/facts.js';
import { captureSnapshot, fixSheet } from '../src/export/snapshot.js';

function compare(a, b, contexts = ['Executive summary', 'Results']) {
  const sources = [a, b].map((text, i) => ({ page: i + 1, sentences: [{ text, context: contexts[i], blockIds: [i] }] }));
  return standardFactSelection(factCandidates(sources, { minCharacters: 20, maxCharacters: 320 })).pairs;
}

it.each([
  ['In Delta, 60% of households received warnings.', 'In Delta, 60 of 200 households received warnings.', 30],
  ['All 80 schools completed a drill in May.', '62 of 80 schools completed a drill in May.', 77.5],
  ['Warning coverage rose by 10% in Delta.', 'Warning coverage rose from 40% to 50% in Delta.', 25],
  ['Warning coverage fell by 10 percent.', 'Warning coverage fell from 50% to 40%.', -20],
  ['Warning coverage fell by 20 percentage points.', 'Warning coverage fell from 50% to 40%.', -10],
  ['In July, 50% of homes had alarms.', 'In July, 1,200 out of 2,000 homes had alarms.', 60],
])('preserves both originals in either order and identifies the basis — %s', (claim, evidence, expected) => {
  for (const [a,b] of [[claim,evidence],[evidence,claim]]) {
    const pairs = compare(a,b);
    expect(pairs).toHaveLength(1);
    expect(pairs[0]).toMatchObject({ method: 'reported-rate', calculation: { calculated: expected, claimSide: a === claim ? 'a' : 'b' } });
    const report = { file: { name: 'review.pdf' }, accepted: true, analysisComplete: true, pages: [], metadata: {}, checks: [],
      consistency: { items: [{ ...pairs[0], id: 'rate', kind: 'same-fact', severity: 'concern' }] } };
    const sheet = fixSheet(captureSnapshot({ report }));
    expect(sheet.fix).toHaveLength(0);
    expect(sheet.check[0].evidence.join(' ')).toContain(claim);
    expect(sheet.check[0].evidence.join(' ')).toContain(evidence);
    if (expected === 25) {
      expect(sheet.check[0].summary).toContain('10 percentage points');
      expect(sheet.check[0].summary).toContain('25%');
    }
  }
});

it.each([
  ['In Marina, 33% of homes had alarms.', 'In Marina, 1 of 3 homes had alarms.'],
  ['In Marina, 33.3% of homes had alarms.', 'In Marina, 1 of 3 homes had alarms.'],
  ['In Marina, 50% of homes had alarms.', 'In Marina, 1 of 0 homes had alarms.'],
  ['In Marina, 50% of homes had alarms.', 'In Marina, 7 of 5 homes had alarms.'],
  ['In Marina, 50% of homes had alarms.', 'In Delta, 1 of 3 homes had alarms.'],
  ['In 2024, 50% of homes had alarms.', 'In 2025, 1 of 3 homes had alarms.'],
  ['In Marina, 50% of schools had alarms.', 'In Marina, 1 of 3 homes had alarms.'],
  ['All 80 schools completed a drill.', '62 of 90 schools completed a drill.'],
  ['All 80 schools completed a drill.', '80 of 80 schools completed a drill.'],
  ['Warning coverage rose by 25%.', 'Warning coverage rose from 40% to 50%.'],
  ['Warning coverage rose by 24%.', 'Warning coverage rose from 40% to 50%.'],
  ['Warning coverage rose by 10 percentage points.', 'Warning coverage rose from 40% to 50%.'],
  ['Warning coverage rose by 10%.', 'Warning coverage rose from 0% to 50%.'],
  ['Warning coverage rose by 10%.', 'Warning coverage rose from 50% to 40%.'],
  ['Warning coverage rose by 10%.', 'Warning coverage rose from 40% to 50% in May.'],
  ['Warning coverage rose by 10%.', 'Warning coverage rose from 40% to 50% of homes.'],
])('allows rounding and skips unsupported or different bases — %s / %s', (a,b) => {
  expect(compare(a,b)).toEqual([]);
});

it('keeps region names in headings separate', () => {
  expect(compare('Warning coverage rose by 10%.', 'Warning coverage rose from 40% to 50%.', ['North', 'South'])).toEqual([]);
});

it('queries a reused percentage only with an explicit switch between a sample and everyone', () => {
  const all = 'In Delta, 72% of all residents received warnings.';
  const sample = 'In Delta, 72 percent of surveyed residents received warnings.';
  for (const [a,b] of [[all,sample],[sample,all]]) {
    expect(compare(a,b)).toMatchObject([{ method: 'different-populations', sample: 'surveyed', population: 'residents' }]);
  }
  expect(compare(all, sample.replace('72', '45'))).toEqual([]);
  expect(compare(all, sample.replace('Delta', 'Marina'))).toEqual([]);
  expect(compare(all, sample.replace('surveyed', 'all surveyed'))).toEqual([]);
  expect(compare(sample, sample.replace('surveyed', 'interviewed'))).toEqual([]);
  expect(compare(sample, all.replace('all ', ''))).toEqual([]);
});

it('matches periods literally and retains owners and group sizes even for unfamiliar units', async () => {
  const { inspectConsistency } = await import('../src/engine/consistency.js');
  const results = (a,b) => inspectConsistency({ metadata: {}, pages: [a,b].map((text,index) =>
    ({number:index+1,blocks:[{id:0,key:'body',text}]})) }).items.filter(x=>x.kind==='same-fact');
  const claim = "In May, 40% of the region's 50 depots closed.";
  const evidence = "In May, 40 of the region's 50 depots closed.";
  expect(results(claim,evidence)[0].calculation.calculated).toBe(80);
  expect(results(claim,evidence.replace('50', '70'))).toEqual([]);
  expect(results(claim,evidence.replace('region', 'city'))).toEqual([]);
  const change = 'Alert coverage rose by 10% between May and June.';
  const rates = 'Alert coverage rose from 40% to 50% between May and June.';
  expect(results(change,rates)[0].calculation.calculated).toBe(25);
  expect(results(change,rates.replace('June','July'))).toEqual([]);
  expect(results('About 40% of households had water.', 'About 10 of 50 households had water.')).toEqual([]);
  expect(results('About 40% of all households had water.', 'About 40% of surveyed households had water.')[0].method).toBe('different-populations');
});
