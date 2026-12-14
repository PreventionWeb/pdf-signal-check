import { expect, it } from 'vitest';
import { factCandidates, standardFactSelection } from '../src/engine/facts.js';
import { captureSnapshot, fixSheet } from '../src/export/snapshot.js';

function compare(a, b, contexts = ['Executive summary', 'Results']) {
  const sources = [a, b].map((text, i) => ({ page: i + 1, sentences: [{ text, context: contexts[i], blockIds: [i] }] }));
  return standardFactSelection(factCandidates(sources, { minCharacters: 20, maxCharacters: 320 }, true)).pairs;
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

it.each([
  ['In Delta, 60% of households received warnings.', 'In Delta, of the 200 households, 60 received warnings.', 30],
  ['All 80 schools completed a drill.', 'Of the 80 schools, 62 completed a drill.', 77.5],
  ['Of 100 homes, 60% had alarms.', 'Among 100 homes, 30 had alarms.', 30],
  ['Between May and July, access rose by 10% relative to May.', 'Access rose from 40% in May to 50% in July.', 25],
  ['Access fell by 10% between May and July.', 'Access fell from 50% in May to 40% in July.', -20],
])('recognises the same denominator or period in a different position — %s', (claim, evidence, calculated) => {
  for (const [a,b] of [[claim,evidence],[evidence,claim]]) {
    expect(compare(a,b)).toMatchObject([{ a: { text: a }, b: { text: b }, method: 'reported-rate', calculation: { calculated } }]);
  }
});

it.each([
  ['Of 100 homes, 60% had alarms.', 'Of 200 homes, 30 had alarms.'],
  ['Of 100 homes, 60% had alarms.', 'Of 100 homes, 60 had alarms.'],
  ['All 80 schools completed a drill.', 'Of 80 schools, 62 students completed a drill.'],
  ['All 80 schools completed a drill.', 'Of 80 schools, 62 surveyed schools completed a drill.'],
  ['Access rose by 10% between May and July.', 'Access rose from 40% in June to 50% in July.'],
  ['Access fell by 20% between May and July.', 'Access fell from 50% in May to 40% in July.'],
  ['Between May and July, access rose by 10% relative to April.', 'Access rose from 40% in May to 50% in July.'],
])('preserves dates, subgroup wording and named totals — %s / %s', (a,b) => {
  expect(compare(a,b)).toEqual([]);
});

it('recognises a sample after the noun without moving the verb surveyed', () => {
  const all = 'In Delta, 72% of all residents had water.';
  expect(compare(all, 'In Delta, 72% of residents surveyed had water.')).toMatchObject([{ method: 'different-populations' }]);
  expect(compare('72% of all residents surveyed the damage.', '72% of residents surveyed the damage.')).toEqual([]);
});

it('keeps a missing condition as a two-sided author query, only for tagged summaries', () => {
  const a = 'The shelters can accommodate 900 people.';
  const b = 'The shelters can house 900 people only if both halls open.';
  const pairs = compare(a,b);
  expect(pairs).toMatchObject([{ method: 'missing-qualification', marker: 'only if' }]);
  expect(compare(b,a,['Results','Executive summary'])).toMatchObject([{ method: 'missing-qualification' }]);
  expect(compare(a,b,['North / Summary','South / Results'])).toEqual([]);
  expect(compare(a,b,['Results','Results'])).toEqual([]);
  expect(compare(a,b.replace('900','800'))).toEqual([]);
  expect(compare(a.replace('900','up to 900'),b)).toEqual([]);
  const report = { file: { name: 'review.pdf' }, accepted: true, analysisComplete: true, pages: [], metadata: {}, checks: [],
    consistency: { items: [{ ...pairs[0], id: 'condition', kind: 'same-fact', severity: 'concern' }] } };
  const sheet = fixSheet(captureSnapshot({ report }));
  expect(sheet.fix).toHaveLength(0);
  expect(sheet.check[0].summary).toContain('only if');
  for (const text of [a,b]) expect(sheet.check[0].evidence.join(' ')).toContain(text);
});

it('matches inventories without borrowing a denominator from another region or year', () => {
  const claim = 'In 2024, 45% of municipal schools in the county had water.';
  const source = 'The county had 180 municipal schools in 2024, of which 45 had water.';
  expect(compare(claim, source)).toMatchObject([{ calculation: { calculated: 25 } }]);
  expect(compare(claim, source.replace('county', 'province'))).toEqual([]);
  expect(compare(claim, source.replace('2024', '2022'))).toEqual([]);
  expect(compare(claim, source.replace('municipal', 'private'))).toEqual([]);
});

it('checks all against all surveyed without inventing a percentage or changing AI inputs', async () => {
  const { inspectConsistency, factSentences } = await import('../src/engine/consistency.js');
  const summary = 'All households in Delta received alerts in 2024.';
  const results = 'In 2024, all surveyed households in Delta received alerts.';
  const report = { metadata: {}, pages: [summary, results].map((text, i) => {
    const blocks = [{ id: 0, key: 'h', role: 'H2', text: i ? 'Results' : 'Executive summary' }, { id: 1, key: 'p', role: 'P', text }];
    return { number: i + 1, blocks, logicalBlocks: blocks };
  }) };
  const flags = () => inspectConsistency(report).items.filter(item => item.kind === 'same-fact');
  expect(factSentences(report)).toEqual([]);
  expect(flags()).toMatchObject([{ method: 'all-vs-sample', values: [], a: { text: summary }, b: { text: results } }]);
  report.pages[1].blocks[1].text = results.replace('Delta', 'Marina');
  expect(flags()).toEqual([]);
  report.pages[1].blocks[1].text = results.replace('2024', '2025');
  expect(flags()).toEqual([]);
  report.pages[1].blocks[1].text = results;
  report.pages[0].blocks[1].text = summary.replace('All households', 'All surveyed households');
  expect(flags()).toEqual([]);
});

it('allows a definite article on a shared population without losing a named owner', () => {
  const count = 'Of the 240 households, 144 reported damage.';
  expect(compare('65% of the households reported damage.', count)).toMatchObject([{ calculation: { calculated: 60 } }]);
  expect(compare('60% of the households reported damage.', count)).toEqual([]);
  expect(compare("65% of the county’s households reported damage.", count)).toEqual([]);
});
