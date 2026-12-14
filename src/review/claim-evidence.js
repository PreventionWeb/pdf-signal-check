import { buildDocumentEvidence, TOPIC_RETRIEVAL_LIMITS } from '../engine/topic-retrieval.js';

export const claimLimit = TOPIC_RETRIEVAL_LIMITS.queryCharacters;
const common = new Set('and are for from has have in is it of on or that the this to was were with'.split(' '));
// Keep decimal values intact. Accept English thousands separators in either spelling.
export const claimToken = /(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|[\p{L}\p{N}]+)/gu;
export const normalizeTerm = word => word.normalize('NFKC').toLowerCase().replaceAll(',', '');
const words = text => (text.match(claimToken) || []).map(normalizeTerm)
  .filter(word => (word.length > 1 || /\d/.test(word)) && !common.has(word));

// Search only on submission. The existing bounded scanner checks all recovered pages
// before retaining at most four matches. Never supplement a miss with unrelated pages.
export function findClaimEvidence(report, input) {
  const query = input.trim();
  if (query.length > claimLimit) return { error: `Shorten your search to ${claimLimit} characters or fewer.` };
  const terms = [...new Set(words(query))];
  if (!terms.length) return { error: 'Try a distinctive word or number.' };
  const document = buildDocumentEvidence(report.pages, { queries: [query], tokenize: words, characters: 440, maxPassages: 4 });
  const result = document.lexicalQueries[0];
  const matches = result.retainedPassageIndices.map(index => withRaisedLinks(report, document.passages.find(p => p.passageIndex === index)));
  return { query, terms, matches, count: result.matchedPassages };
}

// Keep AI suggestions separate from the user's word search and from actual findings.
export function relatedStatements(report) {
  if (report.semantic?.inferencePerformed !== true) return [];
  const usable = side => side?.text?.trim() && report.pages.some(p => p.number === side.page);
  return (report.semantic.factPairs || []).filter(pair => pair.inferencePerformed === true &&
    usable(pair.a) && usable(pair.b) && pair.a.page !== pair.b.page);
}

// Preserve visibly raised link numbers so a note marker beside a count is not
// mistaken for another value. Do not infer the meaning of the link or change the receipt.
export function withRaisedLinks(report, passage) {
  const page = report.pages.find(p => p.number === passage.page);
  const ids = new Set(passage.blockIds);
  const blocks = page.blocks.filter(block => ids.has(block.id));
  if (blocks.map(b => b.text).join(' ') !== passage.text) return passage;
  const displayText = blocks.map((block, i) => {
    const prev = blocks[i - 1]?.quad, box = block.quad;
    if (block.role !== 'Link' || !/^\d{1,3}$/.test(block.text) || prev?.length !== 4 || box?.length !== 4) return block.text;
    const height = prev[3][1] - prev[0][1], rise = box[0][1] - prev[0][1];
    const gap = box[0][0] - prev[1][0];
    if (height <= 0 || gap < -1 || gap > height / 2 || rise < height / 5 || rise > height * .8 ||
        box[3][1] - box[0][1] > height * .8) return block.text;
    return block.text.replace(/\d/g, digit => '⁰¹²³⁴⁵⁶⁷⁸⁹'[digit]);
  }).join(' ');
  return displayText === passage.text ? passage : { ...passage, displayText };
}

// A rule and an AI suggestion can surface the same passages in opposite order.
export function pairId({ a, b }) {
  return JSON.stringify(['pair', ...[a, b].map(p => JSON.stringify([p.page, p.text])).sort()]);
}

// Both strings have normalized whitespace. Never quote part of a word or
// turn a signed quantity into a positive one across a PDF block boundary.
export function wordingIndex(content, query) {
  if (!query) return -1;
  for (let start = content.indexOf(query); start >= 0; start = content.indexOf(query, start + 1)) {
    const end = start + query.length;
    const before = content.slice(Math.max(0, start - 4), start);
    const after = content.slice(end, end + 4);
    if (/[\p{L}\p{N}]$/u.test(before) && /^[\p{L}\p{N}]/u.test(query)) continue;
    if (/[\p{L}\p{N}]$/u.test(query) && /^[\p{L}\p{N}]/u.test(after)) continue;
    if (/^\d/.test(query) && /(?:[−+\-]|\d ?[.,]) ?$/u.test(before)) continue;
    if (/\d$/.test(query) && /^(?: ?[.,] ?\d| ?%)/.test(after)) continue;
    return start;
  }
  return -1;
}
