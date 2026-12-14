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
