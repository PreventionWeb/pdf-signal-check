import { expect, test } from 'vitest';
import { excerptGuidance } from '../src/review/excerpt-guidance.js';
import { editorSearch } from '../src/review/editor-search.js';

const claim = 'In June 2025, 65% of Baytown households received evacuation alerts.';
test('distinguishes a repeated sentence from a shared figure or unrelated percentage', () => {
  expect(excerptGuidance(claim, 'In June 2025, alerts reached 52 of 100 households.')).toMatchObject({
    title: 'Different figures', detail: expect.stringContaining('65%'),
  });
  expect(excerptGuidance(claim, 'See Chapter 65 for household alerts.').title).toBe('Related wording only');
  expect(excerptGuidance(claim, claim).title).toBe('Wording repeated');
  expect(excerptGuidance(claim, 'In 2025, 65 per cent of Baytown households heard the warning.').title).toBe('Figure and wording overlap');
  expect(excerptGuidance(claim, 'Spending on water increased by 65%.').title).toBe('Same digits');
  expect(excerptGuidance(claim, 'In 2025, warnings reached 65 households.').title).toBe('Check the units');
  expect(excerptGuidance(claim, 'In 2025, warnings reached 165 households.').title).toBe('Different figures');
});

test('scopes the year to the sentence containing the figure', () => {
  const hint = excerptGuidance(claim, claim.replace('2025','2024') + ' In June 2025, the number fell.');
  expect(hint.title).toBe('Check the year');
  expect(hint.detail).toContain('2024');
  expect(hint.detail).toContain('2025');
});

test('calls attention to missing figures and approvals without claiming a contradiction', () => {
  expect(excerptGuidance('The recovery fund paid 310 families.', 'The fund approved 310 grants.').title).toBe('Check payment');
  expect(excerptGuidance('Of 1,200 households, 930 applied.', 'Applications from 1200 households.').detail).toContain('930');
  expect(excerptGuidance('Of 1,200 households, 930 applied.', 'We visited 1200 households. Separately, 930 vehicles were counted.').title).toBe('Same digits');
});

test('keeps prompts out of keyword-only searches and preserves the exact excerpt', () => {
  const text = claim.replace('2025','2024');
  const blocks = [{id:1, key:'x', text, role:'P'}];
  const report = {pages:[{number:2,blocks,logicalBlocks:blocks}]};
  expect(editorSearch(report, '', {page:1,text:claim}).matches[0]).toMatchObject({text, guidance:{title:'Check the year'}});
  expect(editorSearch(report, '65').matches[0].guidance).toBeUndefined();
  expect(editorSearch(report, claim, null, false).matches[0].guidance).toBeUndefined();
});

test('keeps dates, forecasts and previous totals with the right count', () => {
  const draft = 'In 2024, teams reached 83 villages.';
  const hint = text => excerptGuidance(draft, text)?.title;
  expect(hint('Teams reached 83 villages in 2023 and 90 in 2024.')).toBe('Check the year');
  expect(hint('In 2023, teams reached 90 villages and in 2024, they reached 83.')).not.toBe('Check the year');
  expect(hint('Teams expected to reach 83 villages but reached 65.')).toBe('Check the forecast');
  expect(hint('Teams reached 83 villages, compared with a forecast of 65.')).not.toBe('Check the forecast');
  expect(hint('The previous count of 83 villages fell to 65.')).toBe('Check the edition');
  expect(hint('Teams reached 83 villages, compared with the previous total of 65.')).not.toBe('Check the edition');
});

test('distinguishes scales and subsets without resolving ambiguous repeated numbers', () => {
  const cost = 'The grant covered 1.5 billion euros.';
  expect(excerptGuidance(cost, 'The grant was 1.5 million euros.').title).toBe('Check the scale');
  expect(excerptGuidance(cost, 'The grant rose from 1.5 million to 1.5 billion euros.').title).not.toBe('Check the scale');
  const group = 'In total, 35 clinics opened.';
  expect(excerptGuidance(group, 'The capital alone opened 35 clinics out of 90.').title).toBe('Check the group');
  expect(excerptGuidance(group, 'Of the 90 planned clinics, 35 opened.').title).not.toBe('Check the group');
});

test('offers a clean prose quote while retaining chart-only search terms and original context', () => {
  const text = 'The project opened 19 village clinics.';
  const blocks = [text, 'Village clinics', '19', '0', '25'].map((text,id) => ({ id, text, role:id ? 'Figure' : 'P' }));
  const search = text => editorSearch({pages:[{number:2,blocks}]}, '', {page:1,text}).matches;
  const matches = search('The project opened 91 village clinics.');
  expect(matches[0]).toMatchObject({text, blockIds:[0]});
  expect(matches.some(m => m.widerContext && m.text.endsWith('19 0 25'))).toBe(true);
  expect(search('The project opened 25 village clinics.')[0].context).toContain('axis labels');
  expect(search('The project opened 25 village clinics.')[0].text).toContain('25');
});

test('compares equivalent decimal scales exactly and keeps units and signs distinct', () => {
  const cue = amount => excerptGuidance('Transit repairs cost 3.2 million dollars.', 'Transit repairs cost ' + amount + '.').title;
  expect(cue('0.00320 billion dollars')).toBe('Same amount after conversion');
  expect(cue('3,200 thousand dollars')).toBe('Same amount after conversion');
  for (const other of ['0.003201 billion dollars', '0.0032 billion euros', '-0.0032 billion dollars']) {
    expect(cue(other)).toBe('Different figures');
  }
});

test('a nationwide percentage can be lower than the regional rate', () => {
  const evidence = 'Alerts reached 82% of residents in towns and 63% nationwide.';
  const hint = text => excerptGuidance(text, evidence).title;
  expect(hint('Alerts reached 82% of residents nationwide.')).toBe('Check the group');
  expect(hint('Alerts reached 63% of residents nationwide.')).not.toBe('Check the group');
  expect(hint('In towns alerts reached 82% of residents.')).not.toBe('Check the group');
});

test('shows the gap without asserting direction, and separates percentage points from percent', () => {
  const rates = 'School attendance was 76% in May and 81% in June.';
  expect(excerptGuidance('School attendance fell by 5 percentage points.', rates).detail).toContain('differ by 5 percentage points');
  expect(excerptGuidance('School attendance fell by 5%.', rates).title).not.toBe('Compare the difference');
  const visits = 'Crews visited 12 schools in March and 21 in April.';
  expect(excerptGuidance('Crews visited 21 schools in April, 8 more than in March.', visits).detail).toContain('differ by 9');
  expect(excerptGuidance('Crews visited 8 more schools.', visits.replace('12', '12%')).title).not.toBe('Compare the difference');
});

test('never relabels a percentage point change as a relative percentage', () => {
  const change = 'Vaccination coverage fell by 4 percentage points.';
  expect(excerptGuidance(change, 'Vaccination coverage fell by 4%.')).toMatchObject({
    title: 'Check the units', detail: expect.stringContaining('percentage points'),
  });
  expect(excerptGuidance(change, 'Vaccination coverage reached 71%.').detail).toContain('4 percentage points');
});

test('does not confuse a suffix with a repeated claim or grouped thousands with a year', () => {
  expect(excerptGuidance('50 families received shelter.', '150 families received shelter.').title).toBe('Different figures');
  expect(excerptGuidance('The programme reached 2,000 families.', 'The programme reached 200 families.').title).toBe('Different figures');
});
