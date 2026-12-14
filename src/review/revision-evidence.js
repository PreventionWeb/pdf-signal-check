import { findRelatedPassages } from './summary-evidence.js';

const clean = text => text.replace(/\s+/gu, ' ').trim();

// Match across blocks within a page, preserving case, signs, numbers and punctuation.
// Retain at most one location per page. Never infer a fix from a match or a miss.
export function revisionEvidence(report, text, related = true) {
  const query = clean(text);
  const matches = [];
  if (!query) return { matches };
  for (const page of report.pages) {
    const blocks = (page.blocks || []).filter(b => b.text?.trim());
    const words = blocks.map(b => clean(b.text));
    const content = words.join(' ');
    let start = content.indexOf(query);
    while (start >= 0) {
      const end = start + query.length;
      const before = content.slice(Math.max(0, start - 2), start);
      const after = content.slice(end, end + 2);
      if (!(/[\p{L}\p{N}]$/u.test(before) && /^[\p{L}\p{N}]/u.test(query)) &&
          !(/\d$/u.test(query) && /^[.,]?\d/.test(after)) &&
          !(/^\d/.test(query) && /(?:[−+\-]|\d[.,])$/u.test(before)) &&
          !(/[\p{L}\p{N}]$/u.test(query) && /^[\p{L}\p{N}]/u.test(after))) {
        let offset = 0;
        const hits = blocks.filter((block, i) => {
          const left = offset;
          offset += words[i].length + 1;
          return left < end && offset - 1 > start;
        });
        matches.push({ page: page.number, blockIds: hits.map(b => b.id).filter(id => id != null), text: query });
        break;
      }
      start = content.indexOf(query, start + 1);
    }
  }
  if (matches.length || !related) return { matches, possible: [] };
  return { matches, possible: findRelatedPassages(report, query).matches?.slice(0, 2) || [] };
}

export function compareDecision(report, item) {
  const replacement = item.action === 'replace' ? revisionEvidence(report, item.note) : null;
  const originals = item.originals.map((p, index) =>
    revisionEvidence(report, p.text, index !== item.replaceIndex || !replacement?.matches.length));
  const pages = evidence => evidence.matches.map(match => match.page);
  return {
    originals, replacement,
    locations: { originals: originals.map(pages), replacement: replacement && pages(replacement) },
    alreadyPresent: !!replacement && item.references.some(p => clean(p.text) === clean(item.note)),
  };
}

// Navigation only. Prefer the earlier location when wording occurs on several
// pages. Opening a possible match never changes the editor's verdict.
export function revisionPreview(item, comparison) {
  const index = item.replaceIndex ?? 0;
  const previous = item.originals[index].page;
  const near = matches => matches.find(match => match.page === previous) || matches[0];
  const original = comparison.originals[index];
  const updated = comparison.replacement;
  return (updated && near(updated.matches)) || near(original.matches) ||
    (updated && near(updated.possible)) || near(original.possible);
}
