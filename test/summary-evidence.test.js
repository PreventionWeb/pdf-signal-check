import { expect, test } from 'vitest';
import { summaryChoices, findRelatedPassages } from '../src/review/summary-evidence.js';
import { claimQuestion } from '../src/export/claim-question.js';

const block = (id, text, role = 'P', key = String(id)) => ({ id, text, role, key });
const summary = 'In June 2025, 65% of Baytown households received evacuation alerts.';
const prior = summary.replace('2025','2024');
const current = 'In June 2025, warnings reached 52 of 100 Baytown households.';
const pages = [
  { number: 1, blocks: [block(1,'Executive summary','H2'), block(2,summary)] },
  { number: 2, blocks: [block(0,prior),block(1,current)] },
];

test('finds a paraphrase before a literal match from another year and keeps exact original locations', () => {
  const report = { pages };
  const [source] = summaryChoices(report);
  const { matches } = findRelatedPassages(report, '', source);
  expect(matches).toMatchObject([
    { page: 2, text: current, blockIds: [1] }, { page: 2, text: prior, blockIds: [0] },
  ]);
  const handoff = claimQuestion({name:'review.pdf'}, summary, [matches[0]], 'Check the period?', source);
  expect(handoff).toContain('Summary to verify from PDF page 1\n\n' + summary);
  expect(handoff).toContain('PDF page 2\n' + current);
  expect(handoff).not.toContain(prior);
  expect(handoff).not.toContain('supplied by the editor');
  expect(findRelatedPassages(report, summary).matches.some(m => m.page === 1)).toBe(true);
});

test('does not silently clip a summary or pick unrelated sections', () => {
  const start = pages[0].blocks[0];
  const blocks = [start, block(0, 'This is a very long summary fragment', 'P', 'x'),
    block(2, 'x'.repeat(350) + '.', 'P', 'x'), block(3, 'Results', 'H2'), block(4, current)];
  expect(summaryChoices({ pages: [{number:1,blocks},pages[1]] })).toEqual([]);
  expect(summaryChoices({ pages: [pages[0]] })).toEqual([]);
  expect(summaryChoices({ pages: [{number:1,blocks:[start, ...Array.from({length:20},(_,i)=>block(i+2,summary))]},pages[1]] })).toHaveLength(12);
});

test('keeps a number connected to its noun across an inline footnote', () => {
  const report = { pages: [{ number:8, blocks: [block(0,'The storm caused 175 direct'), block(1,'13','Link'),
    block(2,'deaths in the region.'), block(3,'This separate paragraph concerns rainfall.')] }] };
  expect(findRelatedPassages(report, 'storm deaths').matches).toMatchObject([{blockIds:[0,1,2],text:'The storm caused 175 direct 13 deaths in the region.'}]);
});

test('scans past early matches while excluding filler, isolated numbers and overlong searches', () => {
  const report = {pages: [...Array.from({length:350},(_,i)=>({number:i+3,blocks:[block(1,prior)]})),pages[1]]};
  const result = findRelatedPassages(report,summary);
  expect(result.matches).toHaveLength(4);
  expect(result.matches[0].text).toBe(current);
  expect(findRelatedPassages(report,'65% in 2024').error).toBeTruthy();
  expect(findRelatedPassages(report,'school repairs in 2024').matches).toEqual([]);
  expect(findRelatedPassages(report,summary.repeat(7)).error).toBeTruthy();
});
