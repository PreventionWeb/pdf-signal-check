import { expect, test } from 'vitest';
import { designerHandoff, orderedDecisions } from '../src/export/designer-handoff.js';

const file = { name: 'Proof.pdf' };
const keep = { action: 'keep', target: 'Schools reopened.', result: {}, selected: [], note: '' };
const replace = {
  action: 'replace', target: 'Caption on page 6', note: 'Grants for 310 families.',
  result: { query: 'private search', matches: [{ text: 'unused match' }] }, selected: [],
};
const hold = {
  action: 'hold', result: { source: { page: 1, text: 'Coverage reached 65%.' } },
  selected: [{ page: 7, text: '52 of 100 households.' }], note: 'Which year?',
};

test('designer receives only chosen evidence, the original claim and explicit instructions', () => {
  const text = designerHandoff(file, [replace, hold]);
  expect(text).toContain('Summary on PDF page 1\nCoverage reached 65%.');
  expect(text).toContain('Question for the author\nWhich year?');
  expect(text).toContain('Supporting excerpt from PDF page 7\n52 of 100 households.');
  expect(text).toContain('Caption on page 6\n\nApproved replacement\nGrants for 310 families.');
  expect(text).not.toMatch(/private search|unused match/);
});

test('review and handoff use the same numbering after changing a decision', () => {
  const original = [keep, replace, hold];
  expect(orderedDecisions(original)).toEqual([hold, replace, keep]);
  const revised = orderedDecisions([keep, replace, { ...hold, action: 'keep', note: '' }]);
  const text = designerHandoff(file, revised);
  expect(revised[0]).toBe(replace);
  expect(text).toContain('1. Draft line or location\nCaption on page 6');
  expect(text).toContain('2. Draft line or location\nSchools reopened.\n\nNo supporting excerpt attached.');
  expect(text).toContain('3. Summary on PDF page 1');
  expect(text).not.toMatch(/Which year|Wait for the author|Editor’s note/);
});
