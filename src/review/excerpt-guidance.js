import { compareScales, differenceHint, figureContext, swappedDigits } from './figure-context.js';
import { claimToken, normalizeTerm, wordingIndex } from './claim-evidence.js';

// Describe what the editor can see in the quoted text only. A matching
// numeral, even in a sentence with the same subject, cannot verify a claim.
const year = /^(?:19|20)\d\d$/;
const percentage = /^\s*(?:%|per\s*cent\b|percentage\b)/i;
const generic = /^(?:about|after|before|between|could|during|from|have|into|more|only|over|than|that|their|these|this|were|will|with|percent|cent|million|billion|reported)$/;
const tokens = text => (text.match(claimToken) || []).map(normalizeTerm);
const plain = text => text.replace(/\s+/g, ' ').trim().toLowerCase();

function figures(text) {
  const values = [];
  for (const match of text.matchAll(claimToken)) {
    const value = normalizeTerm(match[0]);
    if (!/^\d/.test(value) || year.test(match[0])) continue;
    if (/\b(?:chapter|section|figure|table|page|appendix)\s*$/i.test(text.slice(0, match.index))) continue;
    const after = text.slice(match.index + match[0].length);
    const points = /^\s*(percentage points?)\b/i.exec(after)?.[1];
    const percent = !points && percentage.test(after);
    values.push({ index: match.index, raw: match[0], value, percent, points:!!points, label: match[0] + (points ? ' ' + points : percent ? '%' : '') });
  }
  return values;
}

export function excerptGuidance(query, text) {
  if (plain(query).length < 15 || !/[a-z]/i.test(query)) return null;
  if (wordingIndex(plain(text), plain(query)) >= 0) return {
    title: 'Wording repeated', detail: 'Check whether this passage gives an independent source.',
  };
  const wanted = figures(query);
  if (!wanted.length) return null;
  const years = (query.match(claimToken) || []).filter(t => year.test(t));
  const subjects = new Set(tokens(query).filter(t => /^[a-z]{4,}$/.test(t) && !generic.test(t)));
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z])/).map(sentence => {
    const words = tokens(sentence);
    const found = figures(sentence);
    const shared = wanted.filter(a => found.some(b => a.value === b.value));
    const sameFormat = shared.filter(a => found.some(b => a.value === b.value && a.percent === b.percent && a.points === b.points));
    return { sentence, found, shared, sameFormat, years: (sentence.match(claimToken) || []).filter(t => year.test(t)),
      overlap: new Set(words.filter(t => subjects.has(t))).size };
  });
  const best = sentences.sort((a, b) => b.sameFormat.length - a.sameFormat.length ||
    b.shared.length - a.shared.length || b.overlap - a.overlap)[0];
  const missing = wanted.filter(a => !sentences.some(s => s.shared.includes(a)));
  if (missing.length) {
    const difference = differenceHint(query, wanted, best);
    if (difference) return difference;
  }
  if (!best.shared.length) {
    const converted = compareScales(query, wanted, best);
    if (converted) return converted;
    if (!years.length && !best.years.length) {
      const swapped = swappedDigits(query, wanted, best);
      if (swapped) return swapped;
    }
    const other = figures(text);
    return {
      weakOverlap: best.overlap < 2,
      suggest: best.overlap >= 3 && best.found.length === 1 && wanted.length === 1 &&
        !best.found[0].percent && !wanted[0].percent && !best.found[0].points && !wanted[0].points && !years.length && !best.years.length &&
        !/\b(?:thousand|million|billion|trillion)\b/i.test(query + ' ' + best.sentence),
      title: other.length ? 'Different figures' : 'Related wording only',
      detail: `This excerpt doesn’t show ${wanted[0].label}. Check whether the same measure is expressed another way.`,
    };
  }
  const label = best.shared[0].label;
  if (!best.sameFormat.length && (best.shared[0].points || best.found.some(f => f.points && f.value === best.shared[0].value))) return {
    title: 'Check the units', detail: 'One passage uses percentage points. Check whether the other gives a percentage, a count or a change in the rate.',
  };
  if (!best.sameFormat.length) return {
    title: 'Check the units', detail: `One passage uses a percentage for ${best.shared[0].value} and the other doesn’t. Compare the count and the percentage.`,
  };
  const contextual = figureContext(query, wanted, years, best);
  if (contextual) return { ...contextual, suggest: best.overlap >= 2 };
  if (years.length && best.years.length && !best.years.some(y => years.includes(y))) return {
    title: 'Check the year', detail: `The sentence with ${best.sameFormat[0].label} mentions ${best.years[0]}. The claim mentions ${years[0]}.`,
  };
  if (/\bpaid\b/i.test(query) && /\bapproved\b/i.test(best.sentence) && !/\bpaid\b/i.test(best.sentence)) return {
    title: 'Check payment', detail: 'Approval alone doesn’t establish payment. Ask when the money was paid.',
  };
  if (missing.length) return {
    title: 'Partial match', detail: `Check ${missing[0].label} separately. Those digits are missing from this excerpt.`,
  };
  if (best.sameFormat.length < wanted.length || best.overlap < 2) return {
    title: 'Same digits', detail: `Check what ${label} refers to. The subject, scope or units may differ.`,
  };
  return {
    title: 'Figure and wording overlap',
    detail: `Check the group, units and period for ${label} before using this as evidence.`,
  };
}
