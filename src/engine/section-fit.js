import { normalizeTitle } from './titles.js';

/** How far a heading may have moved and still be compared: sections either side, in document order. */
const NEARBY = 5;
const HEADING = /^H[1-6]?$/;

/**
 * Tidies a heading for the model only; the report keeps the original wording. Small capitals often extract as "C ONCLUSIONS",
 * and numbering or capitals add nothing to meaning. The document's own vocabulary decides whether split letters are one word.
 */
export function headingCleaner(pages = []) {
  const lower = new Set(), upper = new Set();
  for (const page of pages) for (const block of page.logicalBlocks || []) if (!HEADING.test(block.role || '')) {
    for (const word of String(block.text || '').match(/\p{L}+/gu) || []) {
      if (word.length > 1 && word === word.toUpperCase() && word !== word.toLowerCase()) upper.add(word); else lower.add(word.toLowerCase());
    }
  }
  return text => {
    let value = String(text).replace(/\s+/g, ' ').trim()
      .replace(/(?<!\p{L})(\p{Lu}) (\p{Lu}{2,})(?!\p{L})/gu, (whole, first, rest) => {
        if (lower.has((first + rest).toLowerCase())) return first + rest;
        // "A NEW PLAN" and "Y ADAPTACIÓN" are two words; "C ONCLUSIONS" is not.
        return lower.has(rest.toLowerCase()) || upper.has(rest) || /[AIOEYÀ]/.test(first) ? whole : first + rest;
      })
      .replace(/^\d{1,2}(?:\.\d{1,2})*[.):]?\s+(?=\D{3})/, ''); // Section numbers, not years.
    const letters = value.match(/\p{L}/gu) || [];
    if (letters.length && letters.filter(letter => /\p{Lu}/u.test(letter)).length / letters.length > 0.6) {
      value = value.replace(/\p{L}+/gu, word => upper.has(word) && !lower.has(word.toLowerCase()) ? word : word.toLowerCase());
      value = value.charAt(0).toUpperCase() + value.slice(1);
    }
    return value || String(text);
  };
}

/** Unbroken runs of sections spread across a long document, so headings are compared with their real neighbours. */
export function sectionRuns(sections, budget, length = 20) {
  if (sections.length <= budget) return sections;
  const runs = Math.max(1, Math.floor(budget / length)), size = Math.min(length, budget), step = runs > 1 ? (sections.length - size) / (runs - 1) : 0;
  const chosen = new Set(Array.from({ length: runs }, (_, run) => Array.from({ length: size }, (_, i) => Math.floor(run * step) + i)).flat());
  return sections.filter((_, i) => chosen.has(i));
}

/** Titles and labels that recur, or that only name a page's function, say nothing about which text belongs under them. */
export function placeableHeadings(sections, title = '') {
  const counts = new Map(), key = section => normalizeTitle(section.heading?.text || '');
  for (const section of sections) counts.set(key(section), (counts.get(key(section)) || 0) + 1);
  const saved = normalizeTitle(title);
  return section => counts.get(key(section)) === 1 && key(section) !== saved
    && !/^(?:conclusions|executive summary|(?:table of )?contents|acknowledge?ments)$/i.test(section.heading.modelText || section.heading.text);
}
const level = item => Number(String(item.heading.role || '').slice(1)) || 1;
/** A parent's introduction naturally describes its subsections, so a good match there is not a misplacement. */
function nested(items, a, b) {
  const [first, last] = a < b ? [a, b] : [b, a], parent = level(items[first]);
  return items.slice(first + 1, last + 1).every(item => level(item) > parent);
}

/**
 * Would this heading and a nearby one fit better if exchanged? Sections of one report share vocabulary, so a heading's own score
 * says little alone. Adds how much better the neighbour's text fits this heading to half of how much better this text fits the neighbour's.
 * `fit(a, b)` scores heading a against text b.
 */
export function betterPlace(items, index, fit) {
  const item = items[index], own = fit(item, item), name = normalizeTitle(item.heading.text);
  let best = null;
  for (const [at, other] of items.entries()) {
    if (other === item || Math.abs(other.position - item.position) > NEARBY || normalizeTitle(other.heading.text) === name || nested(items, index, at)) continue;
    const similarity = fit(item, other), gain = similarity - own + (fit(other, item) - fit(other, other)) / 2;
    if (!best || gain > best.gain) best = { heading: other.heading, similarity, gain };
  }
  return best;
}
