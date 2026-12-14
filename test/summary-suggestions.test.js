import { expect, test } from 'vitest';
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
