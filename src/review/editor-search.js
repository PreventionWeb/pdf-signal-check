import { crossingParagraph, finishExcerpt } from './summary-layout.js';
import { excerptGuidance } from './excerpt-guidance.js';
import { wording } from '../engine/wording.js';
import { claimToken, findClaimEvidence, normalizeTerm } from './claim-evidence.js';
import { findRelatedPassages } from './summary-evidence.js';

// Keep page context separate from the matched text and its highlight. Never
// reconstruct cells from flattened numbers or infer headers across a page break.
function nearby(page, passage) {
  const blocks = page.blocks;
  const ids = new Set(passage.blockIds);
  const first = blocks.findIndex(b => ids.has(b.id));
  if (first < 0) return '';
  const last = blocks.findLastIndex(b => ids.has(b.id));
  const selected = blocks.slice(first, last + 1).filter(b => ids.has(b.id));
  if (selected.some(b => b.role === 'Figure')) return 'Includes text from a figure. Some numbers may be axis labels. Check the original page.';
  const table = blocks.slice(first, last + 1).some(b => b.role === 'TD');
  if (table) {
    let start = first;
    while (start && ['TD', 'TH'].includes(blocks[start - 1].role)) start--;
    const heading = blocks.slice(start, last + 1).findIndex(b => b.role === 'TH');
    if (heading < 0) return '';
    start += heading;
    const caption = blocks[start - 1]?.text || '';
    const labels = [];
    for (let i = start; i <= last && blocks[i].role === 'TH' && labels.length < 16; i++) {
      const next = blocks[i + 1];
      if (next?.role === 'TD' && blocks[i].quad?.[0] && next.quad?.[0] &&
          Math.abs(blocks[i].quad[0][1] - next.quad[0][1]) < 3) break;
      if (labels.length && blocks[i].key && blocks[i].key === blocks[i - 1].key) labels[labels.length - 1] += ' ' + blocks[i].text;
      else labels.push(blocks[i].text);
    }
    return [/^table\s+\d/i.test(caption) && !passage.text.includes(caption) && caption.slice(0, 160),
      labels.length && 'Table labels — ' + labels.join(' · ').slice(0, 220)].filter(Boolean).join('\n');
  }
  const lines = [];
  if (first) {
    const prior = blocks.slice(Math.max(0, first - 3), first);
    // Headings and graphics are not continuations of a prose excerpt.
    const start = prior.findLastIndex(b => /^(?:H[1-6]?|Figure)$/.test(b.role)) + 1;
    const before = prior.slice(start).map(b => b.text).join(' ');
    if (before && !/[.!?]$/.test(before)) lines.push('Before — ' + before.slice(-200));
  }
  if (!/[.!?]$/.test(passage.text)) {
    const after = blocks.slice(last + 1, last + 4).map(b => b.text).join(' ');
    if (after) lines.push('After — ' + after.slice(0, 200));
  }
  return lines.join('\n');
}

const comparisonKinds = new Set(['comparison', 'level', 'duration']);
const ignore = /^(?:than|from|with|this|that|were|between|more|less|statistically|year|last|previous|same|over|under|will|would|could|have|been|only|into|each|both|which)$/;
const words = value => new Set(value.toLowerCase().match(/\b(?:[a-z]{4,}|\d+(?:[.,]\d+)*)\b/g) || []);
const year = /^(?:19|20)\d\d$/;
const subjectWord = term => /^[a-z]/.test(term) && !ignore.test(term);

// If the subjects exchange places, the comparison should also reverse.
// Require a distinct shared label on each side of "than". A generic noun
// repeated on both sides (e.g. "households") cannot identify a side.
function reversedSubjects(query, sentence) {
  function sides(text) {
    const parts = text.split(/\bthan\b/i);
    if (parts.length !== 2) return [];
    return parts.map(words);
  }
  const [a, b] = sides(query), [c, d] = sides(sentence);
  if (!a || !c) return false;
  const crosses = (left, right, otherLeft, otherRight) =>
    [...left].some(w => subjectWord(w) && right.has(w) && !otherLeft.has(w) && !otherRight.has(w));
  return crosses(a, d, b, c) && crosses(b, c, a, d);
}

// A promise, a completed action and a forecast are different editorial claims.
// Keep these prompts local to the passage the user is comparing.
function caveat(query, sentence) {
  if (/\b(?:may|might|could|possibly|estimated|expected|projected|not|never|unless|if)\b/i.test(query)) return null;
  for (const [assertion, limitation] of [
    [/\bwill\b/i, /\b(?:may|might|could|propos(?:al|ed)|projected|forecast|considering)\b/i],
    [/\b(?:caused|led to|resulted in)\b/i, /\b(?:could not|cannot|unable to|association|associated with|correlated with)\b/i],
    [/\b(?:received|paid|treated|delivered|completed)\b/i, /\b(?:up to|eligible for|plans to|expects to|projected to|expected to)\b/i],
  ]) {
    const a = query.match(assertion), b = sentence.match(limitation);
    if (a && b && !assertion.test(sentence) && !limitation.test(query)) return [a[0], b[0]];
  }
  return null;
}

// These are prompts to review a specific excerpt, never verdicts or findings.
export function contrastHint(query, text) {
  const draft = wording(query);
  const terms = words(query);
  for (const sentence of text.split(/(?<=[.!?])\s+(?=[A-Z])/)) {
    const candidates = words(sentence);
    const shared = [...candidates].filter(term => terms.has(term));
    if ([...terms].some(w => year.test(w)) && [...candidates].some(w => year.test(w)) && !shared.some(w => year.test(w))) continue;
    const subjects = shared.filter(subjectWord);
    if (subjects.length < 2) continue;
    const number = shared.some(w => /^\d/.test(w) && !year.test(w));
    if (number) {
      const qualification = caveat(query, sentence);
      if (qualification) return qualification;
    }
    const other = wording(sentence);
    if (!draft || !other) continue;
    const reversed = comparisonKinds.has(draft.kind) && comparisonKinds.has(other.kind) && reversedSubjects(query, sentence);
    if (draft.kind !== other.kind && !reversed) continue;
    if (reversed !== (draft.positive === other.positive)) continue;
    if (number || (draft.kind === 'comparison' && subjects.length >= 4)) return [draft.marker, other.marker];
  }
  return null;
}

// A search window can include chart ticks after a complete paragraph.
// Keep the original window available, but offer a precise prose citation
// when the paragraph itself contains the matching terms.
function beforeFigure(page, hit, terms) {
  if (hit.displayText || hit.blockIds.length < 2) return null;
  const ids = new Set(hit.blockIds);
  const blocks = page.blocks.filter(b => ids.has(b.id));
  const end = blocks.findIndex(b => b.role === 'Figure');
  if (end < 1 || blocks[end - 1].role !== 'P' || blocks.slice(end).some(b => b.role !== 'Figure') ||
      blocks.map(b => b.text).join(' ') !== hit.text) return null;
  const prose = blocks.slice(0, end);
  const text = prose.map(b => b.text).join(' ');
  const present = new Set((text.match(claimToken) || []).map(normalizeTerm));
  if (!/[.!?]$/.test(text) || !terms.some(t => present.has(t)) ||
      (hit.text.match(claimToken) || []).some(t => terms.includes(normalizeTerm(t)) && !present.has(normalizeTerm(t)))) return null;
  return { page: hit.page, text, blockIds: prose.map(b => b.id) };
}

export function editorSearch(report, input, source = null, includeRelated = true) {
  const query = source?.text || input.trim();
  const scope = source ? { pages: report.pages.filter(p => p.number !== source.page) } : report;
  const exact = findClaimEvidence(scope, query);
  if (exact.error) return exact;
  const related = includeRelated ? findRelatedPassages(scope, query) : null;
  const matches = [];
  const seen = new Set();
  for (let i = 0; i < 4; i++) {
    for (const hit of [exact.matches[i], related?.matches?.[i]]) {
      if (!hit) continue;
      const page = scope.pages.find(p => p.number === hit.page);
      const focused = source && beforeFigure(page, hit, exact.terms);
      for (const passage of [focused, source ? finishExcerpt(page, hit) : hit]) {
        if (!passage) continue;
        const key = JSON.stringify([passage.page, passage.blockIds, passage.text]);
        if (seen.has(key)) continue;
        seen.add(key);
        const context = nearby(page, passage);
        matches.push({ ...passage, passageIndex: matches.length, context, contrast: contrastHint(query, passage.text) });
      }
    }
  }
  // Put a comparison prompt first, then prefer an excerpt that carries a
  // requested figure rather than just the reporting year.
  const numbers = exact.terms.filter(term => /^\d/.test(term) && !/^(?:19|20)\d\d$/.test(term));
  const carriesNumber = text => (text.match(claimToken) || []).some(t => numbers.includes(normalizeTerm(t)));
  const priority = p => p.contrast ? 2 : Number(carriesNumber(p.text));
  // A broad lexical window can contain several independent findings. Keep
  // it as context after the complete, individually selectable statements.
  const broad = new Set(source ? matches.filter(window => !window.contrast && matches.some(p =>
    p.page === window.page && p.blockIds.length < window.blockIds.length &&
    p.blockIds.every(id => window.blockIds.includes(id)) && /[.!?]$/.test(p.text) &&
    window.text.includes(p.text) && priority(p) >= priority(window))) : []);
  if (source && numbers.length) {
    // Offer at most one focused paragraph. Retain the original windows for
    // context and never collapse a separate wording warning.
    const candidates = matches.filter(p => !p.contrast && carriesNumber(p.text));
    outer: for (const before of candidates) {
      const page = scope.pages.find(p => p.number === before.page);
      for (const after of candidates) {
        if (before === after || before.page !== after.page) continue;
        const joined = crossingParagraph(page, before, after, carriesNumber);
        if (!joined || matches.some(p => p.page === joined.page && p.text === joined.text)) continue;
        broad.add(before);
        broad.add(after);
        matches.unshift({ ...joined, passageIndex: matches.length, contrast: contrastHint(query, joined.text) });
        break outer;
      }
    }
  }
  matches.sort((a, b) => Number(broad.has(a)) - Number(broad.has(b)) || priority(b) - priority(a));
  for (const passage of broad) passage.widerContext = true;
  if (source || (includeRelated && exact.terms.length >= 3)) {
    for (const match of matches) {
      if (!match.contrast && !match.widerContext) match.guidance = excerptGuidance(query, match.displayText || match.text);
    }
  }
  // Sharing only a unit (such as "million litres") can surface a different
  // subject. Keep it selectable without presenting a second warning.
  if (source && matches[0]?.guidance?.suggest) {
    for (const match of matches.slice(1)) {
      if (!match.guidance?.weakOverlap) continue;
      match.widerContext = true;
      delete match.guidance;
    }
    matches.sort((a, b) => Number(!!a.widerContext) - Number(!!b.widerContext));
  }
  return { query, source, terms: exact.terms, related: includeRelated, matches, count: matches.length };
}
