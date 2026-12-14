import { describe, expect, it } from 'vitest';
import { standardFactSelection } from '../src/engine/facts.js';
import { inspectConsistency, factSentences } from '../src/engine/consistency.js';
import { captureSnapshot, fixSheet } from '../src/export/snapshot.js';

const title = 'Harbor flood and drought assessment';
function documentWith(a, b, headings = ['Executive summary', 'Results']) {
  const pages = [a, b].map((body, index) => {
    const blocks = [title, headings[index], ...body].map((text, id) => ({
      id, key: index + ':' + id, role: ['H1', 'H2'][id] || 'P', text,
    }));
    return { number: index + 1, blocks, logicalBlocks: blocks };
  });
  return { file: { name: 'study.pdf' }, metadata: { infoTitle: title }, pages, checks: [], accepted: true, analysisComplete: true };
}

describe('numerical review across pages', () => {
  it('retains the original wording, both locations and author request through the handoff', () => {
    const a = ['Flood losses decreased by 20%.', 'Floods affected 12,400 people in Delta in 2025.', 'The recovery programme reached 68 schools in Delta.'];
    const b = ['Flood losses increased by 20%.', '14,200 people were affected by floods in Delta in 2025.', 'The recovery programme reached 86 schools in Delta.'];
    const report = documentWith(a, b);
    const modelInputs = factSentences(report);
    report.consistency = inspectConsistency(report);
    const pairs = report.consistency.items.filter(x => x.kind === 'same-fact');
    expect(pairs.map(x => x.method)).toEqual(['opposite-trends', 'matching-pattern', 'identical-wording']);
    expect(pairs[0].directions).toEqual(['decrease', 'increase']);
    expect(pairs[1].values).toEqual([{ a: 12400, b: 14200, unit: 'people' }]);
    expect(factSentences(report)).toEqual(modelInputs);
    const sheet = fixSheet(captureSnapshot({ report }));
    expect(sheet.fix).toHaveLength(0);
    for (const [i, pair] of pairs.entries()) {
      expect(pair.a).toMatchObject({ text: a[i], blockIds: [i + 2], page: 1 });
      expect(pair.b).toMatchObject({ text: b[i], blockIds: [i + 2], page: 2 });
      const entry = sheet.check.find(item => item.evidence.some(line => line.includes(a[i])));
      expect(entry.evidence.join(' ')).toContain(b[i]);
      expect(entry.change).toContain('source data');
      expect(entry.cropFindingId).toBeNull();
      expect(entry.summary).not.toContain('AI');
    }
  });

  it.each([
    ['Flood losses rose by 20%.', 'Flood losses increased by 20 per cent.'],
    ['Flood losses rose by 20%.', 'Flood losses fell to 20%.'],
    ['Flood losses rose by 20%.', 'Drought losses fell by 20%.'],
    ['In 2024, flood losses rose by 20%.', 'In 2025, flood losses fell by 20%.'],
    ['Flood losses rose by 20%.', 'Flood losses fell by 20 percentage points.'],
    ['Flood losses never rose by 20%.', 'Flood losses never fell by 20%.'],
    ['Flood losses rose by 10% to 20%.', 'Flood losses fell by 10% to 20%.'],
    ['Zone 1 reached 30 schools.', 'Zone 2 reached 45 schools.'],
    ['Floods affected 120 people in Zone 1.', '180 people were affected by floods in Zone 2.'],
    ['Floods affected 120 people in Delta.', '180 people were displaced by floods in Delta.'],
    ['Floods affected 120 people in Delta.', '120 people were affected by floods in Delta.'],
    ['Floods displaced 140 households in Delta.', 'Floods displaced 240 households in Marina.'],
  ])('abstains when scope differs or the change is unsupported — %s / %s', (a, b) => {
    expect(standardFactSelection([{page: 1, text: a}, {page: 2, text: b}]).pairs).toEqual([]);
  });

  it('retains section qualifiers even with a shared report title', () => {
    const report = documentWith(['Flood losses rose by 20%.'], ['Flood losses fell by 20%.'], ['Northern region', 'Southern region']);
    expect(inspectConsistency(report).items.filter(x => x.kind === 'same-fact')).toEqual([]);
  });

  it('handles unequal changes and stops at the shared pair limit', () => {
    const facts = ['Flood losses fell by 12.5%.', 'Flood losses grew by 17 percent.', 'Flood losses grew by 22%.'].map((text, i) => ({ page: i+1, text }));
    const result = standardFactSelection(facts, title, { maxPairs: 1 });
    expect(result.pairs[0]).toMatchObject({ directions: ['decrease','increase'], values: [{a:12.5, b:17, unit:'%'}] });
    expect(result.coverage).toMatchObject({ capped: true, reason: 'result-limit', pairChecks: 1 });
  });
});
