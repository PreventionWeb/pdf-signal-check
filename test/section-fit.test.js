import { it, expect } from 'vitest';
import { betterPlace, headingCleaner, placeableHeadings, sectionRuns } from '../src/engine/section-fit.js';
import { assessSemantic, prepareSemanticWork } from '../src/engine/semantic.js';
import { EmbeddingRunner } from '../src/runtime/embedding-runner.js';
import { getSemanticModel } from '../src/engine/models.js';
import { findingGroups, fixCard, groupHeadingFindings } from '../src/review/workspace.js';

const filler = ' This passage continues with enough ordinary words to be compared by the model in a real report.';
const section = (text, body, page) => ({ heading: { text, role: 'H2', page, keys: [`h${page}`] }, body: { page, text: body + filler, keys: [`b${page}`] } });
/** Vectors by topic: every text shares a common direction, as sections of one report do. */
const topics = ['flood', 'budget', 'school'];
const embed = async texts => texts.map(text => { const v = [1, 0, 0, 0]; topics.forEach((topic, i) => { if (text.toLowerCase().includes(topic)) v[i + 1] = 1; }); const n = Math.hypot(...v); return v.map(x => x / n); });
const run = (sections, modelId = 'bekko-a8m') => assessSemantic({ modelId, checks: ['sections'], metadata: { language: 'en' }, sections }, embed);

it('flags exchanged headings that still share the report’s vocabulary, and names the better section', async () => {
  const swapped = await run([section('Flood warnings', 'The budget rose.', 1), section('Budget changes', 'The flood arrived.', 2), section('School safety', 'Every school took part.', 3)]);
  expect(swapped.sectionItems.map(item => item.status === 'suspected-mismatch')).toEqual([true, true, false]);
  expect(swapped.sectionItems[0].betterMatch).toMatchObject({ heading: 'Budget changes', page: 2 });
  const right = await run([section('Flood warnings', 'The flood arrived.', 1), section('Budget changes', 'The budget rose.', 2), section('School safety', 'Every school took part.', 3)]);
  expect(right.sectionItems.some(item => item.status === 'suspected-mismatch')).toBe(false);
});
it('leaves earlier models on the rule their reports were made with', async () => {
  const result = await run([section('Flood warnings', 'The budget rose.', 1), section('Budget changes', 'The flood arrived.', 2)], 'granite-r2');
  expect(result.sectionItems.some(item => item.status === 'suspected-mismatch')).toBe(false);
});
it('ignores far-away sections and repeated headings', () => {
  const items = ['A', 'A', 'B'].map((text, i) => ({ heading: { text }, position: [0, 1, 9][i], id: i }));
  expect(betterPlace(items, 0, () => 1)).toBeNull();
});
it('does not flag a subsection because its parent’s introduction describes it', () => {
  const fit = (a, b) => a === b ? 0.2 : 0.9, at = (role, position) => ({ heading: { text: `${role} ${position}`, role }, position });
  expect(betterPlace([at('H2', 0), at('H3', 1), at('H3', 2)].slice(0, 2), 1, fit)).toBeNull();
  expect(betterPlace([at('H2', 0), at('H3', 1), at('H3', 2)], 2, fit).heading.text).toBe('H3 1');
  expect(betterPlace([at('H2', 0), at('H2', 1)], 1, fit).heading.text).toBe('H2 0');
});
it('leaves out repeated headings, the publication title and page labels', () => {
  const names = ['Safer Coasts', 'Key points', 'Flood warnings', 'Key points', 'Table of Contents'], sections = names.map((text, i) => section(text, `Text ${i}.`, i + 1));
  expect(sections.filter(placeableHeadings(sections, 'Safer coasts')).map(item => item.heading.text)).toEqual(['Flood warnings']);
});
it('compares unbroken runs from the whole of a long report, within the limit', () => {
  const picked = sectionRuns(Array.from({ length: 200 }, (_, i) => i), 60);
  expect(picked).toHaveLength(60); expect(picked[0]).toBe(0); expect(picked.at(-1)).toBe(199);
  expect(picked.filter((value, i) => i && value !== picked[i - 1] + 1)).toHaveLength(2);
  const nearLimit = sectionRuns(Array.from({ length: 61 }, (_, i) => i), 60);
  expect(new Set(nearLimit).size).toBe(nearLimit.length); expect(nearLimit.length).toBeLessThanOrEqual(60); expect(nearLimit.at(-1)).toBe(60);
});
it('repairs split small capitals for the model without joining real words or losing known acronyms', () => {
  const clean = headingCleaner([{ logicalBlocks: [{ role: 'P', text: 'A new plan for climate adaptation, funded by the EU, reached its conclusions.' }] }]);
  expect(clean('4. C ONCLUSIONS')).toBe('Conclusions');
  expect(clean('2.1. EU A DAPTATION')).toBe('EU adaptation');
  expect(clean('A NEW PLAN')).toBe('A new plan');
  expect(clean('2030 targets')).toBe('2030 targets');
  expect(clean('Κλιματική αλλαγή')).toBe('Κλιματική αλλαγή');
});
it('sends the cleaned heading to the model but keeps the printed one in the report', () => {
  const item = section('3. F LOOD WARNINGS', 'The flood arrived.', 1); item.heading.modelText = 'Flood warnings';
  const { tasks } = prepareSemanticWork({ modelId: 'bekko-a8m', checks: ['sections'], metadata: { language: 'en' }, sections: [item] });
  expect(tasks[0].query).toBe('Flood warnings'); expect(tasks[0].heading.text).toBe('3. F LOOD WARNINGS');
});
it('batches by length yet returns every vector and receipt in the original order', async () => {
  const runner = new EmbeddingRunner(), model = { ...getSemanticModel('bekko-a8m'), dimensions: 1 }, batches = [];
  const tokenizer = batch => { batches.push(batch); return { attention_mask: { tolist: () => batch.map(() => [1]) }, input_ids: { tolist: () => batch.map(text => [text.length]) }, batch }; };
  tokenizer.encode = () => [1]; tokenizer.decode = ids => String(ids[0]);
  runner.loadedKey = model.key; runner.extractor = { tokenizer, model: async ({ batch }) => ({ last_hidden_state: batch }) };
  runner.runtime = { mean_pooling: batch => ({ normalize: () => ({ tolist: () => batch.map(text => [text.length]) }) }) };
  const texts = [90, 3, 80, 4, 5, 70].map(length => 'x'.repeat(length)), { vectors, provenance } = await runner.embed(texts, model);
  expect(vectors).toEqual([[90], [3], [80], [4], [5], [70]]);
  expect(provenance.map(item => [item.index, item.consumedText])).toEqual(texts.map((text, i) => [i, String(text.length)]));
  expect(batches[0].map(text => text.length)).toEqual([3, 4, 5, 70]);
});
it('tells the reader which section the heading may belong to', () => {
  const finding = { id: 'h', title: 'Heading: Flood warnings', category: 'advisory-concern', outcome: 'suspected-mismatch', source: { path: 'semantic.sectionItems[0]' }, evidence: [{ text: 'Flood warnings', page: 1 }],
    comparison: { query: 'Flood warnings', betterMatch: { heading: 'Budget changes', page: 2 } } };
  const card = fixCard(groupHeadingFindings(findingGroups([finding])).problems[0]);
  expect(card.title).toBe('Headings that may belong to a nearby section (1)');
  expect(card.summary).toContain('“Budget changes” (page 2)'); expect(card.summary).toContain('“Flood warnings” (page 1)');
  expect(card.summary).not.toMatch(/little connection/);
});

it('pairs mutual heading swaps in document order with a swap headline', () => {
  const findings = [
    { id: 'b', title: 'Heading: Water visibility', category: 'advisory-concern', outcome: 'suspected-mismatch', source: { path: 'semantic.sectionItems[2]' },
      evidence: [{ text: 'Water visibility', page: 2 }], comparison: { query: 'Water visibility', betterMatch: { heading: 'Staffing budget', page: 2 } } },
    { id: 'a', title: 'Heading: Staffing budget', category: 'advisory-concern', outcome: 'suspected-mismatch', source: { path: 'semantic.sectionItems[0]' },
      evidence: [{ text: 'Staffing budget', page: 2 }], comparison: { query: 'Staffing budget', betterMatch: { heading: 'Water visibility', page: 2 } } },
  ];
  const group = groupHeadingFindings(findingGroups(findings)).problems[0];
  expect(group.members.map(member => member.id)).toEqual(['a', 'b']);
  const card = fixCard(group);
  expect(card.title).toBe('Headings that may be swapped (2)');
  expect(card.summary).toContain('“Staffing budget” and “Water visibility”');
});
