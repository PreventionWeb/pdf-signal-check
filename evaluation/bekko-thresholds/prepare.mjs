// Developer-only. node prepare.mjs <corpus dir> <out.json>: builds labelled pairs through the app's own preparation code.
// The output holds report text and stays outside the repository.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { analyzePdf } from '../../src/engine/analyze.js';
import { prepareSemanticWork, sectionEvidence } from '../../src/engine/semantic.js';
import { buildScreeningRequest } from '../../src/runtime/screening-request.js';
import { factEmbeddingText } from '../../src/engine/facts.js';
const [corpus, out, earlier] = process.argv.slice(2), here = new URL('.', import.meta.url), json = async file => JSON.parse(await readFile(new URL(file, here), 'utf8'));
const log = console.log; console.log = console.warn = () => {};
const labels = await json('labels.json'), translated = await json('../inference-backends/translated-titles.json'), challenge = await json('../numerical-consistency/challenge.json');
const extra = ['ES', 'DE', 'PT', 'IT'].map(code => `tagged/eu-adapt-${code}.pdf`), files = [...labels.documents.map(item => item.file), ...extra];
const reports = Object.fromEntries(await Promise.all(files.map(async file => [file, await analyzePdf(new Uint8Array(await readFile(path.join(corpus, file))), { fileName: path.basename(file) })])));
const split = file => file.startsWith('tagged/eu-adapt') ? 'development' : labels.documents.find(item => item.file === file).split;
const pairs = [], add = (kind, split, label, language, query, evidence, group) => pairs.push({ kind, split, label, language, query, evidence, group });
for (const [part, language, a, b] of labels.titles) {
  add('title', part, 'support', language, a, [b], a);
  for (const [otherPart, otherLanguage, , other] of labels.titles) if (other !== b && otherPart === part && (otherLanguage === language)) add('title', part, 'mismatch', language, a, [other], a);
}
// Different titles in one language, written before this calibration. Alternate titles go to each split.
translated.languages.forEach((language, column) => translated.titles.forEach((row, i) => translated.titles.forEach((other, j) => { if (i < j && i % 2 === j % 2) add('title', i % 2 ? 'held-out' : 'development', 'mismatch', language, row[column], [other[column]], row[column]); })));
// Each heading with its own text, and with the text of every other section in the same report.
for (const file of files) {
  const sections = sectionEvidence(reports[file].pages).filter(item => { const words = item.heading.text.split(/\s+/).length; return words >= 2 && words <= 25; }), language = (reports[file].metadata.language || 'en').slice(0, 2).toLowerCase();
  sections.forEach((item, i) => sections.forEach((other, j) => add('section', split(file), i === j ? 'support' : 'mismatch', language, item.heading.text, [other.body.text], `${file}:${i}`)));
}
// Right and wrong saved descriptions/keywords, with the evidence the app would choose for each query.
const evidenceFor = (document, metadata) => {
  const report = reports[document.file], language = report.metadata.language || document.file.match(/([a-z]{2})\.pdf$/i)?.[1] || 'en';
  const request = buildScreeningRequest({ ...report, metadata: { ...report.metadata, language, subject: null, keywords: null, ...metadata } }, { modelId: 'granite-r2', checks: ['subject', 'keywords'], requestId: 1 });
  return prepareSemanticWork(request).tasks?.filter(task => ['subject', 'keyword'].includes(task.field)).map(task => ({ query: task.query, evidence: task.evidence.map(item => item.text) })) || [];
};
const languageOf = document => document.file.match(/(?:sendai\/|adapt-)([a-z]{2})\.pdf$/i)?.[1].toLowerCase() || 'en';
for (const document of labels.documents) {
  const language = languageOf(document), others = labels.documents.filter(item => item.family !== document.family && languageOf(item) === language && !(['climate policy', 'disaster policy'].includes(item.family) && ['climate policy', 'disaster policy'].includes(document.family)));
  for (const task of evidenceFor(document, { subject: document.subject })) add('subject', document.split, 'support', language, task.query, task.evidence, document.file);
  for (const task of evidenceFor(document, { keywords: document.keywords.join('; ') })) add('keyword', document.split, 'support', language, task.query, task.evidence, document.file);
  for (const other of others) for (const task of evidenceFor(document, { subject: other.subject })) add('subject', document.split, 'mismatch', language, task.query, task.evidence, document.file);
  for (const task of evidenceFor(document, { keywords: labels.unrelatedKeywords[language].join('; ') })) add('keyword', document.split, 'mismatch', language, task.query, task.evidence, document.file);
}
for (const [file, lists] of Object.entries(labels.freshKeywords)) lists.forEach((keywords, wrong) => {
  for (const task of evidenceFor({ file }, { keywords: keywords.join('; ') })) add('keyword', 'fresh', wrong ? 'mismatch' : 'support', languageOf({ file }), task.query, task.evidence, file);
});
const facts = [], requests = [];
for (const file of files) {
  const report = reports[file], language = report.metadata.language ? null : 'en';
  const request = buildScreeningRequest(report, { modelId: 'granite-r2', checks: ['title', 'subject', 'keywords', 'sections'], requestId: 1, languageAssumption: file.startsWith('sendai/') && !file.endsWith('en.pdf') ? null : language });
  requests.push({ file, request }); if (request.facts.length >= 2) facts.push({ file, split: split(file), items: request.facts });
}
const work = requests.flatMap(({ request }) => prepareSemanticWork(request).texts || []);
const texts = [...new Set([...pairs.flatMap(pair => [pair.query, ...pair.evidence]), ...facts.flatMap(item => item.items.map(factEmbeddingText)), ...challenge.cases.flatMap(item => [item.a.text, item.b.text]), ...work])];
// With an earlier output, also list only the texts that still need vectors.
if (earlier) { const known = new Set(JSON.parse(await readFile(earlier, 'utf8')).texts); await writeFile(`${out}.new.json`, JSON.stringify({ texts: texts.filter(text => !known.has(text)), workloads: [] })); }
await writeFile(out, JSON.stringify({ texts, pairs, facts, requests, challenge: challenge.cases, workloads: [] }));
const count = {}; for (const pair of pairs) { const key = `${pair.kind}/${pair.split}/${pair.label}`; count[key] = (count[key] || 0) + 1; }
log(JSON.stringify({ texts: texts.length, count, facts: facts.map(item => [item.file, item.items.length]) }, null, 1));
process.exit(0);
