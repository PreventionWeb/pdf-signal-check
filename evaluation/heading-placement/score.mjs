// Developer-only. node score.mjs <prepared.json> <vectors.json> [results.json]: swapped and correct headings at the two candidate cut-offs.
import { readFile, writeFile } from 'node:fs/promises';
import { betterPlace } from '../../src/engine/section-fit.js';
const [inputFile, vectorFile, out] = process.argv.slice(2), json = async file => JSON.parse(await readFile(file, 'utf8'));
const input = await json(inputFile), vectors = await json(vectorFile), index = new Map(input.texts.map((text, i) => [text, i]));
const dot = (a, b) => { let sum = 0; for (let i = 0; i < a.length; i++) sum += a[i] * b[i]; return sum; }, vector = text => vectors[index.get(text)];
const gain = cut => ({ use: 'compared', test: (items, i) => (betterPlace(items, i, (a, b) => dot(vector(a.query), vector(b.body)))?.gain ?? -9) >= cut });
// The rule and 20-section sampling this replaces.
const before = { use: 'before', test: (items, i) => { const own = dot(vector(items[i].heading.text), vector(items[i].body)); return own < 0.13 && items.some((other, j) => j !== i && Math.abs(j - i) <= 5 && dot(vector(items[i].heading.text), vector(other.body)) >= Math.max(0.13, own + 0.15)); } };
const rules = { before, 'gain 0.25': gain(0.25), 'gain 0.30': gain(0.3) }, same = (a, b) => a.toLowerCase().replace(/\W/g, '') === b.toLowerCase().replace(/\W/g, '');
const rows = input.docs.flatMap(doc => Object.entries(rules).map(([rule, { use, test }]) => {
  const row = { file: doc.file, rule, headings: 0, flagged: 0, swaps: 0, noticed: 0, examples: [] }, chosen = doc.items.filter(item => item[use]);
  chosen.forEach((item, i) => { row.headings++; if (test(chosen, i)) { row.flagged++; row.examples.push(item.heading); } });
  for (let i = 0; i < doc.items.length; i++) for (const step of [1, 2, 3]) {
    const a = doc.items[i], b = doc.items[i + step]; if (!b || same(a.heading.text, b.heading.text)) continue;
    row.swaps++; if (!a[use] && !b[use]) continue;
    const swapped = chosen.map(item => item === a ? { ...a, body: b.body } : item === b ? { ...b, body: a.body } : item);
    if ([a, b].some(item => item[use] && test(swapped, chosen.indexOf(item)))) row.noticed++;
  }
  return row;
}));
const total = (rule, match) => rows.filter(row => row.rule === rule && match.test(row.file)).reduce((sum, row) => ({ headings: sum.headings + row.headings, flagged: sum.flagged + row.flagged, swaps: sum.swaps + row.swaps, noticed: sum.noticed + row.noticed }), { headings: 0, flagged: 0, swaps: 0, noticed: 0 });
const groups = { hurricane: /^nhc/, 'EU English': /^eu.*eng/, 'EU other languages': /^eu.*(?<!eng)\.pdf$/, all: /./ };
const summary = Object.fromEntries(Object.entries(groups).map(([name, match]) => [name, Object.fromEntries(Object.keys(rules).map(rule => [rule, total(rule, match)]))]));
for (const [name, group] of Object.entries(summary)) { console.log(name); console.table(group); }
for (const row of rows) if (row.rule !== 'before' && row.flagged) console.log(row.rule, row.file, JSON.stringify(row.examples).slice(0, 400));
if (out) await writeFile(out, JSON.stringify({ summary, documents: rows.map(({ examples, ...row }) => row) }, null, 1) + '\n');
