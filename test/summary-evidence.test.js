import { expect, test } from 'vitest';
import { summaryChoices, summaryId, summaryProgress, findRelatedPassages } from '../src/review/summary-evidence.js';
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

test('keeps wrapped lines within their own finding and stops at a peer heading', () => {
  const blocks = [
    block(0, 'Key findings', 'H2'), block(1, 'Survey data', 'H3'),
    block(2, 'The proportion of households', 'LBody'), block(3, 'fell to 52%.', 'LBody'),
    block(4, 'All schools reopened in May.', 'LBody'),
    block(5, 'Methods', 'H2'), block(6, 'The sample included 500 people.', 'LBody'),
  ];
  const logicalBlocks = [{ key: '2', node: 7 }, { key: '3', node: 7 }, { key: '4', node: 8 }];
  const report = { pages: [{number: 1, blocks, logicalBlocks}, pages[1]] };
  expect(summaryChoices(report)).toMatchObject([
    { text: 'The proportion of households fell to 52%.', blockIds: [2,3], prompt: expect.stringContaining('direction') },
    { text: 'All schools reopened in May.', blockIds: [4], prompt: expect.stringContaining('whole group') },
  ]);
  expect(summaryChoices({ pages: [{number: 1, blocks: blocks.slice(1)}, pages[1]] })).toEqual([]);
});

test('prioritizes late numerical claims without assigning routine prose to editors', () => {
  const blocks = [pages[0].blocks[0], ...Array.from({ length: 14 }, (_, i) =>
    block(i + 2, 'The survey closed in August.')), block(20, summary)];
  const choices = summaryChoices({ pages: [{number: 1, blocks}, pages[1]] });
  expect(choices).toHaveLength(12);
  expect(summaryProgress(choices).rows.map(row => row.source.text)).toEqual([summary]);
});

test('tracks saved summary decisions by source location across edits and removal', () => {
  const choices = summaryChoices({ pages: [pages[0], {...pages[0], number: 2}] });
  const held = { id: summaryId(choices[0]), action: 'hold' };
  const draft = { id: JSON.stringify(['draft', summary]), action: 'hold' };
  expect(summaryProgress(choices, [draft, held])).toMatchObject({done: 1, held: 1, next: {page: 2}});
  expect(summaryProgress(choices, [{...held, action: 'keep'}])).toMatchObject({done: 1, held: 0});
  expect(summaryProgress(choices, [draft])).toMatchObject({done: 0, held: 0, next: {page: 1}});
});
