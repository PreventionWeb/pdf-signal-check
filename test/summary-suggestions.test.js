import { expect, test, vi } from 'vitest';
import { requestSuggestions } from '../src/review/use-summary-suggestions.js';
import { summaryChoices } from '../src/review/summary-evidence.js';
import { suggestionInput, summarySuggestions } from '../src/review/summary-suggestions.js';

function setup(claim, evidence, role = 'P') {
  const report = { analysisComplete:true, pages:[
    { number:1, blocks:[{role:'H1', text:'Highlights'}, {role:'P', key:'s', id:2, text:claim}] },
    { number:2, blocks:[{role, key:'body', id:8, text:evidence}] },
  ] };
  return suggestionInput(report, summaryChoices(report));
}

test('offers the original claim with the actual selectable evidence and no profile changes', () => {
  const input = setup('The capital spent 14 billion euros on trams.', 'The capital spent 14 million euros on trams.');
  const [result] = summarySuggestions(input);
  expect(result.source).toMatchObject({page:1, blockIds:[2]});
  expect(result.matches[0]).toMatchObject({page:2, blockIds:[8], guidance:{title:'Check the scale'}});
});

test('suppresses weak overlap, alternative scales, routine year comparisons and figure labels', () => {
  const claim = 'The capital spent 14 billion euros on trams.';
  for (const text of ['Other projects cost 14 million.', 'The capital spent 14000 million euros on trams.', claim]) {
    expect(summarySuggestions(setup(claim, text))).toEqual([]);
  }
  expect(summarySuggestions(setup(claim, claim.replace('billion','million'), 'Figure'))).toEqual([]);
  expect(summarySuggestions(setup('In 2025, volunteers visited 48 homes.', 'In 2024, volunteers visited 48 homes.'))).toEqual([]);
});

test('skips incomplete and oversized input without scanning a partial report', () => {
  const choices = [{priority:1, text:'The county has 80 schools.'}];
  expect(suggestionInput({analysisComplete:false}, choices)).toBeNull();
  expect(suggestionInput({analysisComplete:true, pages:[{blocks:Array(30001)}]}, choices)).toBeNull();
});

test('distinguishes a decimal shift from an equivalent conversion', () => {
  const claim = 'The public fund holds 0.72 million dollars.';
  const hint = text => summarySuggestions(setup(claim, text))[0]?.matches[0].guidance;
  expect(hint('The public fund holds 7.2 million dollars.').detail).toContain('factor of 10');
  expect(hint('The public fund holds 720 thousand dollars.')).toBeUndefined();
  expect(hint('The public fund holds 7.2 million euros.')).toBeUndefined();
});

test('separates measured savings from estimates and one month from a period', () => {
  const claim = 'Filters saved 58 tonnes of waste in April.';
  const hint = text => summarySuggestions(setup(claim, text))[0]?.matches[0].guidance.title;
  expect(hint('We expect filters to save 58 tonnes of waste.')).toBe('Check the forecast');
  expect(hint('Filters saved 58 tonnes of waste from April to June.')).toBe('Check the period');
  expect(hint('From April to June, filters saved 58 tonnes of waste each month.')).toBeUndefined();
  expect(hint('Filters saved 58 tonnes of waste in April and 62 in June.')).toBeUndefined();
});

test('names an adjacent digit swap only when the measure matches', () => {
  const claim = 'Teams supplied 1,283 new water meters.';
  const hint = text => summarySuggestions(setup(claim, text))[0]?.matches[0].guidance;
  expect(hint('Dispatch logs list 1,238 new water meters.').detail).toContain('switched places');
  expect(hint('Dispatch logs list 1,238 used water meters.')).toBeUndefined();
  expect(hint('Dispatch logs list 1,328 new water valves.')).toBeUndefined();
  expect(hint('Dispatch logs list 1,238 new water meters in 2024.')).toBeUndefined();
});

test('changing sources stops the worker and ignores queued answers', () => {
  const worker = { postMessage:vi.fn(), terminate:vi.fn() };
  const publish = vi.fn();
  const cancel = requestSuggestions({}, publish, () => worker);
  cancel();
  worker.onmessage({data:['previous PDF']});
  expect(publish).not.toHaveBeenCalled();
  expect(worker.terminate).toHaveBeenCalledTimes(1);
});

test('a timeout is distinct from a successful empty comparison and cannot overwrite a result', () => {
  vi.useFakeTimers();
  try {
    const worker = { postMessage:vi.fn(), terminate:vi.fn() };
    const publish = vi.fn();
    requestSuggestions({}, publish, () => worker);
    vi.runAllTimers();
    worker.onmessage({data:[]});
    expect(publish.mock.calls).toEqual([[null]]);
    requestSuggestions({}, publish, () => worker);
    worker.onmessage({data:[]});
    vi.runAllTimers();
    expect(publish.mock.calls).toEqual([[null], [[]]]);
  } finally {
    vi.useRealTimers();
  }
});
