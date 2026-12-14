import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { proof } from './proof.mjs';

const [set, output, checkout = '.'] = process.argv.slice(2);
const seals = {
  fresh: 'f06326d99e39868d0370bc3cf18d77e5051dbaa15b718cf3c07a8ce7ede756d8',
  dev: 'e858db77f0f505f64de0d996505a3735528d3ff7ea491f0e3ddda5c6637c75cf',
  reserve: 'b13b62b562cb66e6d3a7eade2805eb878387041b2c57b24be1323dbb98872c4d',
};
if (!Object.hasOwn(seals, set) || !output) throw Error('Expected dev|reserve|fresh, output directory and optional app checkout');
const bytes = await readFile(new URL(set + '.json', import.meta.url));
if (createHash('sha256').update(bytes).digest('hex') !== seals[set]) throw Error('Case set changed');
const cases = JSON.parse(bytes);
const app = file => import(pathToFileURL(resolve(checkout,'src',file)));
const { analyzePdf } = await app('engine/analyze.js');
const { editorSearch } = await app('review/editor-search.js');
const { summaryChoices, summaryProgress } = await app('review/summary-evidence.js');
const shortcutPath = resolve(checkout,'src/review/summary-suggestions.js');
const { existsSync } = await import('node:fs');
const shortcuts = existsSync(shortcutPath) ? await app('review/summary-suggestions.js') : null;
const prompts = {
  year:'Check the year', stale:'Check the edition', scale:'Check the scale',
  chart:'Different figures', scope:'Check the group', forecast:'Check the forecast',
};
const results = [];
let automatic = 0;
for (let offset = 0; offset < cases.length; offset += 6) {
  const part = cases.slice(offset,offset+6);
  const pdf = await proof(part);
  await writeFile(resolve(output, set + (offset/6+1) + '.pdf'),pdf);
  const report = await analyzePdf(pdf, {pdfjsOptions:{
    standardFontDataUrl:new URL('../../node_modules/pdfjs-dist/standard_fonts/',import.meta.url).pathname,
  }});
  if (!report.analysisComplete) throw Error('Incomplete analysis');
  const pairs = report.consistency.items.filter(item => item.kind === 'same-fact');
  automatic += pairs.length;
  const choices = summaryChoices(report);
  const { rows } = summaryProgress(choices);
  const input = shortcuts?.suggestionInput(report,choices);
  const offered = input ? shortcuts.summarySuggestions(input) : [];
  for (const {kind,claim,evidence,hold} of part) {
    const source = rows.find(row=>row.source.text===claim)?.source;
    const matches = source ? editorSearch(report,'',source).matches.filter(p=>!p.widerContext) : [];
    const rank = matches.findIndex(p=>p.page===2 && p.text.includes(evidence)) + 1;
    const prompt = rank ? matches[rank-1].guidance?.title : null;
    const flagged = pairs.some(({a,b}) => [a,b].some(p=>p.page===1 && p.text.includes(claim)) &&
      [a,b].some(p=>p.page===2 && p.text.includes(evidence)));
    const shortcut = offered.find(r => r.source.text === claim);
    results.push({kind,hold,offered:!!source,rank,prompt,flagged,
      suggested:!!shortcut, cited:!!shortcut?.matches[0].text.includes(evidence),
      targeted:kind==='text' ? null : rank>0 && rank<=3 && prompt===prompts[kind]});
  }
}
const count = f => results.filter(f).length;
const totals = {automatic, correctFlags:count(r=>r.flagged && r.hold), controlFlags:count(r=>r.flagged && !r.hold),
  offered:count(r=>r.offered),first:count(r=>r.rank===1),topThree:count(r=>r.rank>0 && r.rank<=3),
  suggestedErrors:count(r=>r.hold && r.suggested && r.cited),suggestedControls:count(r=>!r.hold && r.suggested),
  targeted:set === 'fresh' ? null : count(r=>r.hold && r.targeted),controlPrompts:count(r=>!r.hold && r.rank>0 && r.rank<=3 && Object.values(prompts).includes(r.prompt))};
console.log(JSON.stringify({set,totals,results},null,2));
