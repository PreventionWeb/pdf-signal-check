import { expect, test } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ClaimReview } from '../src/review/ClaimReview.jsx';
import { designerHandoff } from '../src/export/designer-handoff.js';
import { findClaimEvidence, pairId } from '../src/review/claim-evidence.js';
import { claimQuestion } from '../src/export/claim-question.js';
import { quantities, similarPairSelection } from '../src/engine/facts.js';
import { SEMANTIC_MODELS } from '../src/engine/models.js';
import recording from '../evaluation/numerical-consistency/confirmation/production-granite-r2-embeddings.json';

const page = (text, number = 1) => ({ number, blocks: [{ id: 0, text }] });

test('finds a late number without unrelated filler or partial decimal matches', () => {
  const pages = Array.from({ length: 510 }, (_, i) => page('There were 3.5 units.', i + 1));
  pages[447] = page('3 of 12,400 families received assistance.', 448);
  for (const query of ['3', '12400', '12,400']) {
    expect(findClaimEvidence({ pages }, query).matches).toMatchObject([{ page: 448, blockIds: [0] }]);
  }
  expect(findClaimEvidence({ pages }, '400').matches).toEqual([]);
  expect(findClaimEvidence({ pages }, 'the and').error).toBeTruthy();
  expect(findClaimEvidence({ pages }, 'a'.repeat(351)).error).toBeTruthy();
});

test('distinguishes raised links from inline counts in the handoff without editing source data', () => {
  const box = (x, y, h) => [[x,y],[x+10,y],[x+10,y+h],[x,y+h]];
  const blocks = [
    { id: 0, text: '12 cases', quad: box(0, 0, 10) },
    { id: 1, text: '13', role: 'Link', quad: box(11, 4, 6) },
    { id: 2, text: '7', role: 'Link', quad: box(22, 4, 6) },
  ];
  const report = { pages: [{ number: 8, blocks }, page('other cases', 9)] };
  const { query, matches } = findClaimEvidence(report, '12 cases');
  const text = claimQuestion({ name: 'sample.pdf' }, query, [matches[0]], 'Check the introduction?');
  expect(text).toContain('Check the introduction?');
  expect(text).toContain('PDF page 8\n12 cases ¹³ 7');
  expect(text).not.toContain('other cases');
  expect(matches[0].text).toBe('12 cases 13 7');
  expect(blocks[1].text).toBe('13');
});

test('offers both sides of a recorded Granite suggestion only for completed, locatable inference', () => {
  const pages = recording.texts.slice(0, 2).map((text, i) => page(text, i + 1));
  const candidates = pages.map(({ number, blocks: [{ text }] }) => ({ page: number, text, quantities: quantities(text), blockIds: [0] }));
  const model = SEMANTIC_MODELS.find(m => m.key === 'granite-r2');
  const { pairs } = similarPairSelection(candidates, recording.vectors.slice(0, 2), model.thresholds.factHigh);
  expect(pairs).toHaveLength(1);
  const render = (inferencePerformed, completed, visible = pages) => renderToStaticMarkup(React.createElement(ClaimReview, {
    report: { pages: visible, semantic: { inferencePerformed, factPairs: [{ ...pairs[0], inferencePerformed: completed }] } },
  }));
  const html = render(true, true);
  for (const candidate of candidates) expect(html.replace(/<\/?mark>/g, '')).toContain(candidate.text);
  for (const incomplete of [render(false, true), render(true, false), render(true, true, pages.slice(0, 1))])
    expect(incomplete).not.toContain('Harbor');
});

test('reopening a reversed comparison retains the approved side and avoids a second decision', () => {
  const a = { page: 1, text: 'Reached 40 families.', context: 'Summary' };
  const b = { page: 2, text: 'Reached 60 families.' };
  const pair = { a, b };
  const decision = {
    id: pairId(pair), result: { pair }, selected: [a, b], side: '2', action: 'replace',
    target: 'Replace excerpt 2 only', note: 'Reached 40 families in June.',
  };
  const html = renderToStaticMarkup(React.createElement(ClaimReview, {
    report: { pages: [] }, decisions: [decision], initialPair: { a: b, b: a },
  }));
  expect(html).toContain(decision.note);
  expect(html.indexOf('Excerpt 1 · Page 1')).toBeGreaterThan(0);
  expect(html.indexOf('Excerpt 2 · Page 2')).toBeGreaterThan(html.indexOf('Excerpt 1 · Page 1'));
  expect(html).not.toContain('claim-query');
  expect(pairId({ a, b: { ...b, page: 3 } })).not.toBe(decision.id);
  const text = designerHandoff({ name: 'Proof.pdf' }, [decision]);
  expect(text).toContain('Replace excerpt 2 only\n\nApproved replacement\n' + decision.note);
  expect(text).toContain('Excerpt 1 from PDF page 1\nReached 40 families.\nContext in the PDF — Summary');
  expect(text).toContain('Excerpt 2 from PDF page 2\nReached 60 families.');
});
