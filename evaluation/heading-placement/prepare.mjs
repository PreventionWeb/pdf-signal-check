// Developer-only. node prepare.mjs <out.json> <pdf>...: sections and model inputs through the app's own code. Output holds report text; keep it outside the repository.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { analyzePdf } from '../../src/engine/analyze.js';
import { prepareSemanticWork, sectionEvidence } from '../../src/engine/semantic.js';
import { getSemanticModel } from '../../src/engine/models.js';
const [out, ...files] = process.argv.slice(2), log = console.log; console.log = console.warn = () => {};
const docs = [];
for (const file of files) {
  const report = await analyzePdf(new Uint8Array(await readFile(file)), { fileName: path.basename(file) }), sections = sectionEvidence(report.pages);
  const items = budgeted => (prepareSemanticWork({ modelId: 'bekko-a8m', checks: ['sections'], metadata: { language: 'en', infoTitle: report.metadata.infoTitle }, sections: budgeted }).tasks || [])
    .map(task => ({ heading: { text: task.heading.text, page: task.heading.page, role: task.heading.role }, query: task.query, body: task.evidence[0].text }));
  // Every eligible section, then which of them the app would compare in one run.
  const all = Array.from({ length: Math.ceil(sections.length / 60) }, (_, i) => sections.slice(i * 60, i * 60 + 60)).flatMap(items), key = item => `${item.heading.page}|${item.heading.text}|${item.body}`;
  const positions = new Map(sections.map((section, i) => [`${section.heading.page}|${section.heading.text}|${section.body.text.slice(0, 800)}`, i])), compared = new Set(items(sections).map(key));
  const step = sections.length / 20, spread = new Set(sections.length <= 20 ? sections.map((_, i) => i) : Array.from({ length: 20 }, (_, i) => Math.floor(i * step)));
  docs.push({ file: path.basename(file), language: report.metadata.language, sections: sections.length, items: all.map(item => ({ ...item, position: positions.get(key(item)), compared: compared.has(key(item)), before: spread.has(positions.get(key(item))) })) });
  log(path.basename(file), report.metadata.language, 'sections', sections.length, 'eligible', all.length, 'compared', docs.at(-1).items.filter(item => item.compared).length, 'cleaned', all.filter(item => item.query !== item.heading.text).length);
}
await writeFile(out, JSON.stringify({ texts: [...new Set(docs.flatMap(doc => doc.items.flatMap(item => [item.query, item.heading.text, item.body])))], workloads: [], docs, budget: getSemanticModel('bekko-a8m').budget.sections }));
process.exit(0);
