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

describe('paraphrased measurements', () => {
  const compare = (a,b,headings) => inspectConsistency(documentWith([a],[b],headings)).items.filter(x => x.kind === 'same-fact');
  const locations = 'Crews restored power to 24 clinics in Delta and 36 in Marina.';
  it('uses only the count for the named place and preserves both source statements', () => {
    const claim = 'Crews restored power to 36 clinics in Delta.';
    for (const [a,b,x,y] of [[claim,locations,36,24],[locations,claim,24,36]]) {
      const report = documentWith([a],[b]);
      report.consistency = inspectConsistency(report);
      const review = fixSheet(captureSnapshot({ report }));
      expect(review.fix).toHaveLength(0);
      expect(review.check).toHaveLength(1);
      expect(review.check[0].summary).toContain('Delta');
      for (const sentence of [a,b]) expect(review.check[0].evidence.join(' ')).toContain(sentence);
      expect(compare(a,b)).toMatchObject([{ location: 'Delta', values: [{ a:x, b:y, unit:'clinics' }] }]);
    }
    expect(compare(claim.replace('Delta','Marina'),locations)).toEqual([]);
    expect(compare(claim,locations,['April','May'])).toEqual([]);
    expect(compare(claim,locations.replace('clinics','schools'))).toEqual([]);
    expect(compare(claim,locations.replace('24','about 24'))).toEqual([]);
  });

  it('resolves reversed place order and a shared noun even with written counts', () => {
    const a = 'Landslides blocked eight roads in Northport and five in Eastbank.';
    const b = 'Five roads in Northport and eight in Eastbank were cut off by landslides.';
    expect(compare(a,b)).toMatchObject([
      { location:'Northport', values:[{ a:8, b:5 }] }, { location:'Eastbank', values:[{ a:5, b:8 }] }
    ]);
    expect(compare(a,'Five roads in Eastbank and eight in Northport were cut off by landslides.')).toEqual([]);
  });

  it('keeps moved dates, locations and hazard types attached to each count', () => {
    const a = 'In Port Azul, 910 households were affected by storm surges on 7 May 2023.';
    const b = 'On 7 May 2023, storm surges affected 610 households in Port Azul and flash floods affected another 300 households there.';
    expect(compare(a,b)).toMatchObject([{ location:'Port Azul', values:[{ a:910, b:610 }] }]);
    for (const other of [b.replace('7 May','8 May'), b.replace('Port Azul','Port Green'), b.replace('storm surges','high winds')])
      expect(compare(a,other)).toEqual([]);
  });

  it('keeps the service, denominator and dates when comparing relative growth', () => {
    const a = 'The share of households with safe drinking water rose by 20% between March and June 2025.';
    const b = 'Safe drinking water was available to 60% of households in March 2025 and 80% in June 2025.';
    expect(compare(a,b)[0].calculation.calculated).toBeCloseTo(100/3);
    for (const other of [a.replace('20%','20 percentage points'), a.replace('20%','33%'), a.replace('safe ',''), a.replace('households','families'), a.replace('2025','2024')])
      expect(compare(other,b)).toEqual([]);
  });
});
