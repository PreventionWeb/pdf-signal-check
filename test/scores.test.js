import { expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { analyzePdf } from '../src/engine/analyze.js';
import { pdfScores, scoreBand } from '../src/review/scores.js';

const load = async name => analyzePdf(new Uint8Array(await readFile(new URL(`../public/samples/${name}.pdf`, import.meta.url))), { fileName: `${name}.pdf` });

it('ranks the public samples from well prepared to poorly prepared', async () => {
  const [good, partly, poor] = await Promise.all(['well-prepared', 'partly-prepared', 'poorly-prepared'].map(load));
  const [g, p, b] = [good, partly, poor].map(report => pdfScores(report).overall);
  expect(g).toBeGreaterThan(p);
  expect(p).toBeGreaterThan(b);
  expect(scoreBand(g)).toBe('good');
  expect(scoreBand(b)).toBe('poor');
});
it('leaves undecided checks out instead of counting them for or against', async () => {
  const report = await load('well-prepared');
  const scores = pdfScores(report);
  const undecided = { ...report, metadataConsistency: { ...report.metadataConsistency, status: 'uncertain' } };
  const ai = pdfScores(undecided).categories.find(category => category.id === 'ai');
  expect(ai.audits.find(audit => audit.id === 'title-match').score).toBeNull();
  expect(ai.decided).toBe(scores.categories.find(category => category.id === 'ai').decided - 1);
  expect(pdfScores({ ...report, analysisComplete: false })).toBeNull();
});
it('keeps the travel-further bonus out of the overall score', async () => {
  const report = await load('well-prepared');
  const scores = pdfScores(report);
  const mean = Math.round(scores.categories.reduce((sum, category) => sum + category.score, 0) / scores.categories.length);
  expect(scores.overall).toBe(mean);
});

it('preserves high scores but reserves the positive overall verdict for reports with no actions', async () => {
  const { ScoreGauges } = await import('../src/review/ScoreGauges.jsx');
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const scores = pdfScores(await load('well-prepared'));
  const render = counts => renderToStaticMarkup(createElement(ScoreGauges, { scores, counts }));
  const idle = render({ fix: 0, check: 0, travel: 3, unknown: 2 });
  expect(idle).toContain('Good');
  for (const counts of [{fix:1,check:0},{fix:0,check:2}]) {
    const review = render(counts);
    expect(review).not.toContain('Good');
    expect(review).toContain('Review needed');
    expect(review).toContain(`Overall score: ${scores.overall} out of 100`);
    expect(review).not.toContain('score-gauge--good');
  }
  expect(scores.band).toBe('good');
});

it('accounts for every excluded core check without counting bonus items twice', async () => {
  const { ScoreGauges } = await import('../src/review/ScoreGauges.jsx');
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const scores = pdfScores(await load('well-prepared'));
  const html = renderToStaticMarkup(createElement(ScoreGauges, { scores }));
  const detail = html.match(/<summary>Why [^<]+<\/summary>(.*?)<\/details>/)?.[1];
  expect(detail?.match(/<li>/g)?.length).toBe(scores.total - scores.decided);
  for (const audit of scores.categories.flatMap(c => c.audits).filter(a => a.score == null))
    expect(detail).toContain(audit.label);
});

it('does not turn unresolved consistency checks into passes or hide a real concern', () => {
  const score = items => pdfScores({analysisComplete:true,consistency:{items}}).categories.find(c=>c.id==='consistency');
  const draft = {kind:'draft',severity:'concern'};
  const contents = {kind:'contents-wording',severity:'unresolved'};
  expect(score([draft,contents]).score).toBe(score([draft]).score);
  const audit = (items,id) => score(items).audits.find(a=>a.id===id).score;
  expect(audit([contents],'contents')).toBeNull();
  expect(audit([{kind:'different',severity:'unresolved'}],'names')).toBeNull();
  expect(audit([contents,{kind:'contents-page',severity:'concern'}],'contents')).toBe(0);
});

it('credits descriptions and keywords in XMP and leaves unreadable fields undecided', () => {
  const fields = metadata => pdfScores({analysisComplete:true,metadata}).categories.find(c=>c.id==='ai')
    .audits.filter(a=>['description','keywords'].includes(a.id)).map(a=>a.score);
  expect(fields({xmpProperties:{description:['Flood response'],subject:['Floods']}})).toEqual([1,1]);
  expect(fields({xmpError:'invalid XML'})).toEqual([null,null]);
  expect(fields({})).toEqual([0,0]);
});
