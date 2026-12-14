import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { analyzePdf } from '../../src/engine/analyze.js';
import { factSentences } from '../../src/engine/consistency.js';
import { prepareSemanticWork } from '../../src/engine/semantic.js';
import { conflictingValues, standardFactSelection } from '../../src/engine/facts.js';
import { editorSearch } from '../../src/review/editor-search.js';
import { findClaimEvidence } from '../../src/review/claim-evidence.js';
import { findRelatedPassages } from '../../src/review/summary-evidence.js';

const digest = data => createHash('sha256').update(data).digest('hex');
const bytes = await readFile(new URL('cases.json', import.meta.url));
const sha256 = digest(bytes);
if (sha256 !== '6e267fb5a829ab88452c86cdca10fe1062591896268747a41d388a90648f0c91') throw Error('Benchmark changed');
const { docs, cases } = JSON.parse(bytes);
const directory = process.argv[2];
if (!directory) throw Error('Supply a directory of local reference PDFs. See README.md.');
const results = [];

function draft(text, number) {
  const blocks = [{ id: 0, key: 'p', role: 'P', text }];
  return { number, blocks, logicalBlocks: blocks };
}

// Check the harness separately on identical wording with and without a changed count.
for (const value of [40, 60]) {
  const pages = [40, value].map((n, i) => draft('Floods destroyed ' + n + ' homes in June.', i + 1));
  const { pairs } = standardFactSelection(factSentences({ pages }, { standard: true }));
  if (pairs.length !== Number(value !== 40)) throw Error('Selector control failed');
}

// A page alone is too easy on short reports. Require the reference number
// in the returned passage as a minimum, without treating that as proof.
function rank(matches, { page, anchor }) {
  const number = anchor.replace(/[% ,]/g, '').replace('.', '\\.');
  const token = new RegExp('(?<![0-9.])' + number + '(?![0-9]|[.][0-9])');
  return matches.findIndex(p => p.page === page && token.test(p.text.replace(/(?<=\d),(?=\d)/g, ''))) + 1;
}

for (const { id, sha256: expected } of docs) {
  const pdf = new Uint8Array(await readFile(join(directory, id + '.pdf')));
  if (digest(pdf) !== expected) throw Error('Different PDF for ' + id);
  const report = await analyzePdf(pdf, { pdfjsOptions: {
    wasmUrl: new URL('../../node_modules/pdfjs-dist/wasm/', import.meta.url).pathname,
    standardFontDataUrl: new URL('../../node_modules/pdfjs-dist/standard_fonts/', import.meta.url).pathname,
  } });
  const result = { id, pages: report.file.pages, complete: report.analysisComplete };
  results.push(result);
  if (!report.analysisComplete) {
    result.reason = report.checks.at(-1).summary;
    continue;
  }
  result.nativeFlags = report.consistency.items.filter(i => i.kind === 'same-fact').length;
  const facts = factSentences(report, { standard: true });
  result.factCount = facts.length;
  const modelFacts = factSentences(report);
  result.modelFactCount = modelFacts.length;
  result.rows = [];
  for (const test of cases.filter(c => c.doc === id)) for (const version of ['good', 'bad']) {
    const text = test[version];
    const page = report.pages.length + 1;
    const input = { pages: [draft(text, page)] };
    // A single extra draft statement before all original candidates. Preserve
    // PDF page numbers in both the selector and the independent search task.
    const extra = factSentences(input, { standard: true });
    const { pairs } = standardFactSelection([...extra, ...facts], report.metadata.infoTitle);
    const flagged = pairs.filter(p => p.a.page === page || p.b.page === page);
    // Necessary conditions for an AI suggestion, independent of the actual vectors.
    const work = prepareSemanticWork({ modelId: 'granite-r2', language: 'en', facts: [...factSentences(input), ...modelFacts] });
    const selected = work.factIndices?.length ? work.facts : [];
    const candidate = selected.find(f => f.page === page);
    const evidence = selected.filter(f => rank([f], test));
    const compatible = !!candidate && evidence.some(f => conflictingValues(candidate, f));
    const ordinary = findClaimEvidence(report, text).matches;
    const related = findRelatedPassages(report, text).matches;
    const combined = editorSearch(report, text).matches;
    if (process.env.SHOW_MATCHES) console.error(JSON.stringify({ id, test, version, ordinary, related, combined }));
    result.rows.push({
      kind: test.kind, version, retained: !!extra.length, flags: flagged.map(p => p.method),
      modelDraft: !!candidate, modelEvidence: !!evidence.length, compatible,
      combined: rank(combined, test), hints: combined.filter(p => p.contrast).map(p => ({ page: p.page, markers: p.contrast })),
      ordinaryPage: ordinary.findIndex(p => p.page === test.page) + 1,
      relatedPage: related.findIndex(p => p.page === test.page) + 1,
      ordinary: rank(ordinary, test), related: rank(related, test),
    });
  }
}
function totals(rows) {
  const count = predicate => rows.filter(predicate).length;
  return {
    drafts: rows.length, retained: count(x => x.retained), flagged: count(x => x.flags.length),
    modelDraft: count(x => x.modelDraft), modelBoth: count(x => x.modelDraft && x.modelEvidence),
    compatible: count(x => x.compatible),
    ordinaryPage: count(x => x.ordinaryPage), ordinaryFirst: count(x => x.ordinary === 1),
    ordinary: count(x => x.ordinary), relatedPage: count(x => x.relatedPage),
    relatedFirst: count(x => x.related === 1), related: count(x => x.related),
    combinedFirst: count(x => x.combined === 1), combinedFour: count(x => x.combined && x.combined <= 4),
    combined: count(x => x.combined), hints: count(x => x.hints.length),
    either: count(x => x.ordinary || x.related),
  };
}
const rows = results.flatMap(r => r.rows || []);
const summary = Object.fromEntries(['good', 'bad'].map(version => [version, totals(rows.filter(r => r.version === version))]));
process.stdout.write(JSON.stringify({ sha256, summary, results }, null, 2) + '\n');
