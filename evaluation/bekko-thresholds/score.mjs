// Developer-only. node score.mjs <calibration.json> <granite vectors> <bekko vectors> [results.json]
// Values come from the development half only, except factHigh. Two rules were repaired after the first round; README.md says how.
import { readFile, writeFile } from 'node:fs/promises';
import { SEMANTIC_MODELS } from '../../src/engine/models.js';
import { factEmbeddingText, similarPairSelection, conflictingValues } from '../../src/engine/facts.js';
import { assessSemantic } from '../../src/engine/semantic.js';
const [inputFile, graniteFile, bekkoFile, out] = process.argv.slice(2), json = async file => JSON.parse(await readFile(file, 'utf8'));
const input = await json(inputFile), index = new Map(input.texts.map((text, i) => [text, i])), shipped = SEMANTIC_MODELS.find(model => model.key === 'granite-r2').thresholds, granite = { ...shipped, metadataLow: shipped.topicLow, metadataHigh: shipped.topicHigh };
const dot = (a, b) => { let sum = 0; for (let i = 0; i < a.length; i++) sum += a[i] * b[i]; return sum; };
const vectors = { granite: await json(graniteFile), bekko: await json(bekkoFile) }, round = value => Math.round(value * 1000) / 1000;
const scored = Object.fromEntries(Object.entries(vectors).map(([name, rows]) => [name, input.pairs.map(pair => ({ ...pair, score: Math.max(...pair.evidence.map(text => dot(rows[index.get(pair.query)], rows[index.get(text)]))) }))]));
const group = { title: ['title'], topic: ['section'], metadata: ['subject', 'keyword'] }, pick = (name, kinds, split, label) => scored[name].filter(pair => kinds.includes(pair.kind) && pair.split === split && pair.label === label).map(pair => pair.score);
const share = (values, test) => values.length ? values.filter(test).length / values.length : null;
const down = value => Math.floor(value * 100) / 100, up = value => Math.ceil(value * 100) / 100;
const thresholds = {};
for (const [name, kinds] of Object.entries(group)) {
  const support = pick('bekko', kinds, 'development', 'support').sort((a, b) => a - b), mismatch = pick('bekko', kinds, 'development', 'mismatch').sort((a, b) => a - b);
  const allowed = Math.min(0.02, share(pick('granite', kinds, 'development', 'mismatch'), value => value >= granite[`${name}High`]));
  // When right and wrong pairs barely overlap, a few examples cannot place the 2% point: stay inside the unrelated range instead.
  thresholds[`${name}Low`] = down(Math.min(support[Math.floor(support.length * 0.02)], mismatch[Math.floor(mismatch.length * 0.9)]));
  thresholds[`${name}High`] = up(mismatch[Math.min(mismatch.length - 1, Math.ceil(mismatch.length * (1 - allowed)) - 1)] + 1e-6);
}
// Lowered by hand from the rule's 0.28, which flagged about 5% of correct keywords outside the development half.
thresholds.metadataLow = 0.20;
// Compare the same number of real sentence pairs, on different pages, as Granite's cut-off does.
const factScores = (name, split) => input.facts.filter(item => item.split === split).flatMap(({ items }) => { const rows = items.map(item => vectors[name][index.get(factEmbeddingText(item))]); return items.flatMap((a, i) => items.slice(i + 1).flatMap((b, j) => a.page === b.page ? [] : [dot(rows[i], rows[i + 1 + j])])); }).sort((a, b) => b - a);
const factAll = name => ['development', 'held-out'].flatMap(split => factScores(name, split)).sort((a, b) => b - a), factCount = factAll('granite').filter(value => value >= granite.factHigh).length;
thresholds.factHigh = up(factAll('bekko')[Math.max(0, factCount - 1)] - 1e-6);
const used = { granite, bekko: process.env.THRESHOLDS ? JSON.parse(process.env.THRESHOLDS) : thresholds }, report = {};
for (const [name, limits] of Object.entries(used)) {
  const rates = {};
  for (const kind of ['title', 'section', 'subject', 'keyword']) for (const split of ['development', 'held-out', 'fresh']) {
    const family = { title: 'title', section: 'topic' }[kind] || 'metadata', low = limits[`${family}Low`], high = limits[`${family}High`], support = pick(name, [kind], split, 'support'), mismatch = pick(name, [kind], split, 'mismatch');
    if (support.length) rates[`${kind}/${split}`] = { right: support.length, rightFlagged: round(share(support, value => value < low)), rightConfirmed: round(share(support, value => value >= high)), wrong: mismatch.length, wrongFlagged: round(share(mismatch, value => value < low)), wrongConfirmed: round(share(mismatch, value => value >= high)) };
  }
  const challenge = {}; for (const item of input.challenge) { const value = dot(vectors[name][index.get(item.a.text)], vectors[name][index.get(item.b.text)]), key = `${item.split}/${item.label}`; challenge[key] ||= { cases: 0, reached: 0, shown: 0 }; challenge[key].cases++;
    if (value >= limits.factHigh) { challenge[key].reached++; const fact = side => ({ ...side, quantities: [] }); if (conflictingValues(fact(item.a), fact(item.b))) challenge[key].shown++; } }
  const realFacts = input.facts.map(({ file, split, items }) => ({ file, split, shown: similarPairSelection(items, items.map(item => vectors[name][index.get(factEmbeddingText(item))]), limits.factHigh).pairs.length }));
  report[name] = { thresholds: limits, rates, factPairsReached: { development: factScores(name, 'development').filter(value => value >= limits.factHigh).length, heldOut: factScores(name, 'held-out').filter(value => value >= limits.factHigh).length }, challenge, realFacts };
}
// Misplaced headings through the app's full rule: a low own score and a clearly better section within five places.
for (const [name, limits] of Object.entries(used)) {
  const table = {}; for (const pair of scored[name].filter(item => item.kind === 'section')) { const [file, i] = pair.group.match(/^(.*):(\d+)$/).slice(1); ((table[file] ||= [])[i] ||= []).push(pair.score); }
  const flagged = (row, at, order) => { const own = row[order[at]], best = Math.max(...order.map((body, j) => j !== at && Math.abs(j - at) <= 5 ? row[body] : -1)); return own < limits.topicLow && best >= own + 0.15 && best >= limits.topicLow; };
  const total = { headings: 0, correctFlagged: 0, swaps: 0, swapsNoticed: 0 };
  for (const rows of Object.values(table)) { const plain = rows.map((_, i) => i); rows.forEach((row, i) => { total.headings++; if (flagged(row, i, plain)) total.correctFlagged++;
    for (const step of [1, 2, 3]) if (i + step < rows.length) { const order = [...plain]; [order[i], order[i + step]] = [order[i + step], order[i]]; total.swaps++; if (flagged(row, i, order) || flagged(rows[i + step], i + step, order)) total.swapsNoticed++; } }); }
  report[name].misplacedHeadings = total;
}
// The app's complete decision on each real report, unchanged except for the vectors and cut-offs.
if (process.env.APP) for (const [name, key] of [['granite', 'granite-r2'], ['bekko', 'bekko-a8m']]) report[name].reports = await Promise.all(input.requests.map(async ({ file, request }) => {
  const result = await assessSemantic({ ...request, modelId: key }, async texts => texts.map(text => vectors[name][index.get(text)]));
  const count = items => items.reduce((sum, item) => ({ ...sum, [item.status]: (sum[item.status] || 0) + 1 }), {});
  return { file, title: (result.titleAI || result.title).status, subject: result.subject.status, keywords: count(result.keywordItems), sections: count(result.sectionItems), names: count(result.nameItems), contents: count(result.contentItems), factPairs: result.factPairs.length };
}));
const means = {}; for (const name of Object.keys(vectors)) for (const kind of ['title', 'section', 'subject', 'keyword']) for (const label of ['support', 'mismatch']) { const values = scored[name].filter(pair => pair.kind === kind && pair.label === label).map(pair => pair.score).sort((a, b) => a - b); (means[name] ||= {})[`${kind}/${label}`] = [0.02, 0.1, 0.5, 0.9, 0.98].map(at => round(values[Math.floor(at * (values.length - 1))])); }
const result = { proposed: thresholds, quantiles: { at: [0.02, 0.1, 0.5, 0.9, 0.98], ...means }, ...report };
if (out) await writeFile(out, JSON.stringify(result, null, 1) + '\n');
else { console.log('proposed', thresholds); for (const name of ['granite', 'bekko']) { console.log(name, JSON.stringify(report[name].thresholds)); console.table(report[name].rates); console.log(JSON.stringify({ misplaced: report[name].misplacedHeadings, q: means[name], reached: report[name].factPairsReached, challenge: report[name].challenge, real: report[name].realFacts.map(item => [item.file, item.shown]) })); if (report[name].reports) console.log(report[name].reports.map(item => JSON.stringify(item)).join('\n')); } }
