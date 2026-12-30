// Developer-only. node prepare.mjs <corpus dir> <out.json>: extracts trial inputs from local public PDFs with the app's own engine.
// The output holds report text and stays outside the repository; see README.md for sources.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { analyzePdf } from '../../src/engine/analyze.js';
import { prepareSemanticWork, sectionEvidence } from '../../src/engine/semantic.js';
import { buildScreeningRequest } from '../../src/runtime/screening-request.js';
const [corpus, out] = process.argv.slice(2), here = new URL('.', import.meta.url);
const json = async file => JSON.parse(await readFile(new URL(file, here), 'utf8'));
console.warn = () => {}; const log = console.log; console.log = () => {};
const read = async file => analyzePdf(new Uint8Array(await readFile(path.join(corpus, file))), { fileName: path.basename(file) });
const SECTION_DOCS = [...['EN', 'FR', 'ES', 'DE', 'PT', 'IT'].map(language => [`tagged/eu-adapt-${language}.pdf`, language.toLowerCase()]), ['public/4.pdf', 'en'], ['public/7.pdf', 'en'], ['tagged/nhc-idalia.pdf', 'en']];
const reports = Object.fromEntries(await Promise.all([...SECTION_DOCS.map(([file]) => file), 'public/1.pdf', 'public/9.pdf'].map(async file => [file, await read(file)])));
const headings = SECTION_DOCS.flatMap(([file, language]) => sectionEvidence(reports[file].pages).filter(section => section.heading.text.split(/\s+/).length >= 2)
  .map(section => ({ doc: file, language, heading: section.heading.text, body: section.body.text })));
// Overlapping windows of page text, so a search result is a passage and not a whole page.
const passages = [1, 4, 7, 9].flatMap(id => reports[`public/${id}.pdf`].pages.flatMap(page => {
  const text = (page.logicalBlocks?.length ? page.logicalBlocks : page.blocks).map(block => block.text).join(' ').replace(/\s+/g, ' ');
  return Array.from({ length: Math.max(1, Math.ceil((text.length - 200) / 400)) }, (_, i) => ({ doc: id, page: page.number, text: text.slice(i * 400, i * 400 + 600) })).filter(item => item.text.length >= 80);
}));
const claims = (await json('../public-reports/cases.json')).cases.filter(item => item.doc !== 6);
const evidence = [...await json('../summary-support/evidence-check.json'), ...await json('../summary-support/evidence-fresh.json')].map(({ claim, evidence, distractor }) => ({ claim, evidence, distractor }));
const workloads = ['tagged/eu-adapt-EN.pdf', 'public/4.pdf'].map(file => ({ file, texts: prepareSemanticWork(buildScreeningRequest(reports[file], { modelId: 'granite-r2', checks: ['title', 'subject', 'keywords', 'sections'], requestId: 1, languageAssumption: reports[file].metadata.language ? null : 'en' })).texts }));
await writeFile(out, JSON.stringify({ headings, passages, claims, evidence, sendai: JSON.parse(await readFile(path.join(corpus, 'sendai.json'), 'utf8')), workloads }));
log(JSON.stringify({ headings: headings.length, passages: passages.length, claims: claims.length, evidence: evidence.length, workloads: workloads.map(item => item.texts.length) }));
process.exit(0);
