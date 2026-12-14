import { expect, test } from 'vitest';
import { crossingParagraph, finishExcerpt } from '../src/review/summary-layout.js';
import { editorSearch, contrastHint } from '../src/review/editor-search.js';
import { inspectConsistency } from '../src/engine/consistency.js';
import { designerHandoff } from '../src/export/designer-handoff.js';

const page = (number, ...texts) => {
  const blocks = texts.map((text, id) => ({ id, key: 'p' + id, role: 'P', text }));
  return { number, blocks, logicalBlocks: blocks };
};
const comparisons = (a, b) => inspectConsistency({
  metadata: { language: 'en' }, pages: [page(1, a), page(2, b)],
}).items.filter(item => item.kind === 'same-fact');

test('standard comparisons catch reversed wording with equal figures and retain both originals', () => {
  for (const [a, b] of [
    ['Rural households paid 15 percent more than urban households.', 'Rural households paid 15 percent less than urban households.'],
    ['The change of 21 percent was statistically significant.', 'The change of 21 percent was not statistically significant.'],
    ['The county gained 18 hectares of wetland last winter.', 'The county lost 18 hectares of wetland last winter.'],
  ]) {
    expect(comparisons(a, b)).toMatchObject([{ method: 'opposed-wording', a: { text: a }, b: { text: b } }]);
    expect(comparisons(a, a)).toEqual([]);
  }
});

test('different periods and inverted metrics are not automatic contradictions', () => {
  const a = 'In 2021, rural households paid 15 percent more than urban households.';
  const b = 'In 2022, rural households paid 15 percent less than urban households.';
  expect(comparisons(a, b)).toEqual([]);
  expect(contrastHint(a, b)).toBeNull();
  expect(contrastHint('The coastal forecast was 20 percent more accurate than the baseline.',
    'The coastal forecast had errors 20 percent lower than the baseline.')).toBeNull();
  expect(contrastHint('The station recorded 15 percent more rain than last year.',
    'The station did not record 15 percent less rain than last year.')).toBeNull();
});

test('combined search preserves summary exclusion, deduplicates results and supports a lone number', () => {
  const source = { page: 1, text: 'Families received storm alerts.' };
  const report = { pages: [page(1, source.text), page(3, 'A warning reached the family.'), page(5, 'The total was 275.3 tons.')] };
  const result = editorSearch(report, '', source);
  expect(result.matches).toMatchObject([{ page: 3 }]);
  expect(editorSearch(report, source.text, null, false).matches).toMatchObject([{ page: 1 }]);
  expect(editorSearch(report, '275.3').matches).toMatchObject([{ page: 5 }]);
  expect(editorSearch(report, '275').matches).toEqual([]);
});

test('context follows selected excerpts into the handoff without changing source locations', () => {
  const p = page(7, 'Table 3. Sites inspected', 'Warehouses', 'Open', 'spaces', 'Other', 'Total', '40', '52', '11');
  p.blocks.forEach((b, i) => { if (i) b.role = i < 6 ? 'TH' : 'TD'; });
  p.blocks[3].key = p.blocks[2].key;
  const report = { pages: [p] };
  const result = editorSearch(report, '52');
  const passage = result.matches[0];
  const text = designerHandoff({ name: 'Report.pdf' }, [{ result, target: 'Sites', action: 'hold', note: 'Verify totals', selected: [passage] }]);
  expect(text).toContain('Warehouses · Open spaces · Other');
  expect(passage.blockIds).toEqual(p.blocks.map(b => b.id));
  expect(text).not.toContain('undefined');
  const prose = page(3, 'The council reported '.repeat(20) + 'that 42 people', 'received a warning the next day.');
  const match = editorSearch({ pages: [prose] }, 'warning').matches[0];
  expect(match.context).toContain('42 people');
  expect(match.blockIds).toEqual([1]);
});

test('reversing groups also reverses the expected comparison direction', () => {
  const draft = 'North district queues were 15 minutes longer than south district queues.';
  expect(contrastHint(draft, 'South district queues were 15 minutes shorter than north district queues.')).toBeNull();
  expect(contrastHint(draft, 'South district queues were 15 minutes longer than north district queues.')).toEqual(['longer', 'longer']);
  expect(contrastHint('New pumps will save 120 hours of maintenance.', 'New pumps could save 120 hours of maintenance.')).toEqual(['will', 'could']);
});

test('summary comparisons lead with distinct source statements and retain wider context', () => {
  const text = 'In June 2025, 65% of Baytown households received evacuation alerts.';
  const prior = text.replace('2025', '2024');
  const current = 'In June 2025, warnings reached 52 of 100 Baytown households.';
  const report = { pages: [page(1, text), page(2, prior, current, 'All schools reopened in May.')] };
  const { matches } = editorSearch(report, '', { page: 1, text });
  expect(matches.slice(0, 2).map(p => p.text)).toEqual(expect.arrayContaining([prior, current]));
  expect(matches.filter(p => p.widerContext)).toEqual([matches.at(-1)]);
  expect(matches.at(-1).text).toContain(prior + ' ' + current);
});

test('recovers a split numerical paragraph without crossing a chart or column', () => {
  const blocks = ['Unrelated text.', 'The survey counted 38 people in', 'one town and 72 in another.', 'Other results.']
    .map((text,id) => ({id, text, height:10, quad:[[20, [600,570,557,200][id]]]}));
  const recover = () => crossingParagraph({number: 2, blocks}, {blockIds:[0,1]}, {blockIds:[2,3]}, s => /38|72/.test(s));
  expect(recover()).toEqual({page:2, blockIds:[1,2], text:'The survey counted 38 people in one town and 72 in another.'});
  blocks[2].quad = [[200,557]];
  expect(recover()).toBeNull();
  blocks[2].quad = [[20,400]];
  expect(recover()).toBeNull();
});

test('keeps the denominator and final qualification in the excerpt and original highlight', () => {
  const report = page(1, 'Full figures were available for 115', 'of the 171 participants', 'in the sample.', 'Unrelated sentence.');
  report.blocks.forEach((b, i) => Object.assign(b, { height: 10, quad: [[20, 200 - 12 * i]] }));
  const hit = {page: 1, blockIds: [0], text: report.blocks[0].text};
  expect(finishExcerpt(report, hit)).toMatchObject({
    blockIds: [0,1,2], text: 'Full figures were available for 115 of the 171 participants in the sample.',
  });
  report.blocks[1].role = 'TD';
  expect(finishExcerpt(report, hit)).toBe(hit);
});

test('a summary handoff keeps the prose citation clear of adjacent page titles', () => {
  const p = page(2, 'Readiness review', 'Source notes', 'The storage capacity is 36 million litres.');
  p.blocks[0].role = 'H1';
  p.blocks[1].role = 'H2';
  const result = editorSearch({pages:[p]}, '', {page:1,text:'The storage capacity is 3.6 million litres.'});
  const match = result.matches.find(m => m.blockIds.length === 1);
  const text = designerHandoff({name:'Trial.pdf'}, [{result, action:'hold', note:'Verify capacity.', selected:[match]}]);
  expect(text).toContain('The storage capacity is 36 million litres.');
  expect(text).not.toContain('Readiness review');
  expect(text).not.toContain('Source notes');
});

test('keeps incidental unit overlap under wider context after a specific comparison', () => {
  const draft = {page:1, text:'The new settling tanks saved 47 million litres in their first year.'};
  const source = 'Engineers expect the new settling tanks to save 47 million litres in year one.';
  const capacity = 'The ridge reservoir opened with a storage capacity of 36 million litres.';
  const {matches} = editorSearch({pages:[page(2,capacity,source)]}, '', draft);
  expect(matches[0].guidance.title).toBe('Check the forecast');
  const extra = matches.find(m => m.text === capacity);
  expect(extra.widerContext).toBe(true);
  expect(extra.guidance).toBeUndefined();
});
