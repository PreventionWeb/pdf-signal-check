import { expect, test } from 'vitest';
import { readRevision, revisionFile, revisionNotes } from '../src/export/revision.js';
import { compareDecision, revisionEvidence, revisionPreview } from '../src/review/revision-evidence.js';

const file = { name: 'Report.pdf' };
const hash = 'a'.repeat(64);
const a = { page: 1, text: 'Grants paid to 30 families.', blockIds: ['old-1'] };
const b = { page: 2, text: 'Grants approved for 30 families.', blockIds: ['old-2'] };
const replacement = { action: 'replace', result: { source: a, matches: ['unused text'] }, note: b.text, selected: [b] };
const page = (number, ...texts) => ({ number, blocks: texts.map((text, i) => ({ id: number * 10 + i, text })) });

test('revision file includes only chosen text and decisions and targets the correct side', () => {
  const pair = { ...replacement, result: { pair: { a, b } }, selected: [a, b], side: '2', note: 'Check the audit.' };
  const draft = { action: 'hold', result: { query: 'private' }, selected: [], target: 'Caption on cover', note: 'Is this current?' };
  const text = JSON.stringify(revisionFile(file, hash, [replacement, pair, draft]));
  expect(text).not.toMatch(/unused text|private|blockIds|old-1/);
  const plan = readRevision(text);
  expect(plan.decisions[1].replaceIndex).toBe(1);
  expect(plan.decisions[2].originals).toEqual([{ page: null, text: draft.target }]);
  expect(() => readRevision(JSON.stringify({ file, pages: [] }))).toThrow();
  plan.decisions[0].replaceIndex = 1;
  expect(() => readRevision(JSON.stringify(plan))).toThrow();
});

test('both old and approved wording can remain, even on different pages and split across blocks', () => {
  const plan = revisionFile(file, hash, [replacement]);
  const report = { pages: [page(2, b.text), page(5, 'Grants paid', 'to  30 families.'), page(7, b.text)] };
  const check = compareDecision(report, plan.decisions[0]);
  expect(check.originals[0].matches[0].blockIds).toEqual([50, 51]);
  expect(check.alreadyPresent).toBe(true);
  expect(check.locations).toEqual({ originals: [[5]], replacement: [2, 7] });
  const text = revisionNotes(file, { plan, reviews: [{ locations: check.locations, verdict: 'Needs work' }] }, hash);
  expect(text).toContain('Same PDF');
  expect(text).toContain('Needs work');
  expect(text).toContain('2, 7');
  expect(text).not.toContain('Verified');
});

test('a different number, a missing page or a partial number does not verify a correction', () => {
  const report = { pages: [page(1, 'Grants paid to 35 families.'), page(2, '150 5.50 1,500 −50 50.3')] };
  const evidence = revisionEvidence(report, a.text);
  expect(evidence.matches).toEqual([]);
  expect(evidence.possible[0].page).toBe(1);
  expect(revisionEvidence(report, '50').matches).toEqual([]);
  expect(revisionEvidence({ pages: [] }, b.text).matches).toEqual([]);
  const plan = revisionFile(file, null, [replacement]);
  expect(revisionNotes(file, { plan, reviews: [] })).toContain('Not reviewed');
});

test('a completed review shows unresolved decisions independently of the PDF score', () => {
  const plan = revisionFile(file, null, [replacement, replacement, replacement]);
  const reviews = [{ verdict: 'Needs work' }, { verdict: 'Verified' }];
  expect(revisionNotes(file, { plan, reviews })).toContain('1 verified · 1 needs work · 1 not reviewed');
  reviews.push({ verdict: 'Needs work' });
  expect(revisionNotes(file, { plan, reviews })).toContain('1 verified · 2 need work');
});

test('revision navigation follows the replacement at the original location without exporting guesses', () => {
  const plan = revisionFile(file, null, [replacement]);
  const item = plan.decisions[0];
  const comparison = compareDecision({pages:[page(1,b.text),page(2,b.text)]}, item);
  expect(revisionPreview(item, comparison)).toMatchObject({page:1,text:b.text});
  const changed = compareDecision({pages:[page(1,'Grants paid to 45 families.')]}, item);
  expect(revisionPreview(item, changed)?.page).toBe(1);
  expect(revisionNotes(file, {plan, reviews:[{locations:changed.locations, verdict:'Needs work'}]})).not.toContain('45 families');
});

test('exact wording preserves split signs and skips misleading partial matches', () => {
  const report = {pages:[page(1, '−','50%'),page(2, '150%'),page(3, '50%')]};
  expect(revisionEvidence(report,'50%').matches.map(m => m.page)).toEqual([3]);
  expect(revisionEvidence(report,'50').matches).toEqual([]);
});

test('a replacement copied from the other excerpt does not pull the preview away from the unchanged target', () => {
  const pair = { ...replacement, result:{pair:{a,b}}, selected:[a,b], side:'1', note:b.text };
  const [item] = revisionFile(file, null, [pair]).decisions;
  const check = compareDecision({pages:[page(1,a.text),page(2,b.text)]},item);
  expect(check.alreadyPresent).toBe(true);
  expect(revisionPreview(item,check)).toMatchObject({page:1,text:a.text});
});
