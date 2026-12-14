import { openingColumn } from './summary-layout.js';
import { originalPassages } from '../engine/topic-retrieval.js';
import { claimLimit, claimToken, normalizeTerm, withRaisedLinks } from './claim-evidence.js';

const paragraphLimit = 4096;
const heading = /^(?:\d{1,2}\.\s+)?(?:executive summary|summary|key findings|highlights|abstract)\s*:?$/i;

// Invite review based on what a reader could misunderstand, never on a
// predicted error. Prefer a specific question over a generic number check.
function cue(text) {
  if (/\b(?:report|volume|chapter|section)\b.{0,100}\bwill (?:provide|present|discuss|describe|cover)\b/i.test(text))
    return [0, 'Does this description match the planned scope?'];
  if (/\b(?:caused|led to|resulted in|due to|because of|prevented)\b/i.test(text))
    return [5, 'Does the evidence show a cause, or only a link?'];
  if (/\b(?:more|less|fewer|higher|lower|longer|shorter)\b.{0,80}\bthan\b|\b(?:increased|decreased|fell|rose|grew|declined|doubled)\b/i.test(text))
    return [5, 'Check the direction of change, the groups and the starting point.'];
  if (/\b(?:all|every|none|everyone|nobody|only|always|never)\b(?!-)/i.test(text))
    return [4, 'Does the evidence cover the whole group described here?'];
  if (/\b(?:will|projected|forecast|estimated|predicted|expected|could|may have)\b/i.test(text))
    return [4, 'Is this an observed result, an estimate or a forecast?'];
  if (/%|\bper\s*cent\b|\b\d+ of \d+\b/i.test(text))
    return [5, 'Check the period and who or what was counted in the total.'];
  if (/\b(?:paid|approved|received|delivered|allocated|pledged|distributed|committed)\b/i.test(text))
    return [4, 'Check what was promised, approved or actually delivered.'];
  if (/\d/.test(text.replace(/\b(?:19|20)\d\d\b/g, "")))
    return [2, 'Check the number, unit and date against the source.'];
  return [0, 'Does the rest of the report support this statement?'];
}

export const summaryId = source => JSON.stringify(['summary', source.page, source.key]);

// Some exports label a visually distinct heading as an ordinary paragraph.
// Require larger type than the following prose. A document title beginning
// "Summary of ..." qualifies only for its opening list, never the whole page.
function summaryStart(blocks, index) {
  const block = blocks[index], text = block.text?.trim();
  const tagged = /^H[1-6]?$/.test(block.role);
  if (!tagged && block.role !== 'P') return null;
  const listOnly = /^summary of .{3,110}$/i.test(text) && !/[.!?]$/.test(text);
  if (!listOnly && !heading.test(text)) return null;
  if (!tagged) {
    const body = blocks.slice(index + 1, index + 65).find(b => !['Figure', 'Span', 'Lbl'].includes(b.role));
    if (!['P', 'LBody'].includes(body?.role) || !(body.height > 0 && block.height >= 1.2 * body.height)) return null;
  }
  return { depth: Number(block.role.slice(1)) || 1, listOnly, inferred: !tagged };
}

// Split long paragraphs only at sentence boundaries. A line may contain the
// end of one sentence and the start of another. Preserve both source ranges.
function passages(item) {
  const { text, lines, bullet, ...source } = item;
  const complete = /[.!?][”’"']?$/;
  if (text.length <= claimLimit) {
    return complete.test(text) || bullet ? [{ ...source, text, blockIds: lines.map(line => line.id) }] : [];
  }
  if (bullet || !complete.test(text)) return [];
  const found = [];
  let start = 0;
  for (const match of text.matchAll(/[.!?][”’"']?(?= [A-Z]|$)/g)) {
    const end = match.index + match[0].length;
    const sentence = text.slice(start, end);
    if (/\b(?:[A-Z]|[ap]\.m|Dr|Fig|Mr|Mrs|Ms|No|St|vs|etc)\.$/.test(sentence)) continue;
    if (sentence.length <= claimLimit && /^[A-Z0-9]/.test(sentence)) {
      const blockIds = lines.filter(line => line.start < end && line.end > start).map(line => line.id);
      found.push({ ...source, text: sentence, blockIds, key: [source.key, start] });
    }
    start = end + 1;
  }
  return found;
}

export function summaryChoices(report) {
  const choices = [], sentences = [];
  let readingOrder = 0;
  if (report.pages.length < 2) return choices;
  for (const page of report.pages) {
    let blocks = page.blocks || [];
    if (!blocks.some(b => b.role)) {
      const index = blocks.findIndex(b => heading.test(b.text?.trim()));
      if (index < 0) continue;
      blocks = openingColumn(blocks, index);
    }
    if (!blocks.some((_, i) => summaryStart(blocks, i))) continue;
    const owners = new Map((page.logicalBlocks || []).filter(b => b.key && b.node).map(b => [b.key, b.node]));
    // A missing sentence terminator is acceptable only for a whole list
    // item. Reject fragments interrupted by links or other structure.
    const bulletLines = new Map();
    for (const block of blocks) {
      const node = owners.get(block.key);
      if (node && block.role === 'LBody' && block.text?.trim()) bulletLines.set(node, (bulletLines.get(node) || 0) + 1);
    }
    let section, current, owner, bodyHeight;
    const finish = () => {
      if (!current) return;
      if (current.bullet && current.lines.length !== bulletLines.get(owner)) {
        current = null;
        return;
      }
      for (const passage of current.text.length > paragraphLimit ? [] : passages(current)) {
        if (passage.text.length < 20) continue;
        const [priority, prompt] = cue(passage.text);
        if (section.inferred && !/^[A-Z0-9]/.test(passage.text)) continue;
        const pool = current.text.length > claimLimit ? sentences : choices;
        pool.push({ ...passage, priority, prompt, readingOrder: readingOrder++ });
        pool.sort((a, b) => b.priority - a.priority);
        if (pool.length > 12) pool.pop();
      }
      current = null;
    };
    for (const [index, block] of blocks.entries()) {
      const text = block.text?.trim();
      if (!text) continue;
      const group = owners.get(block.key) || block.key;
      if (current && group !== owner) finish();
      const start = summaryStart(blocks, index);
      if (start || /^H[1-6]?$/.test(block.role)) {
        finish();
        if (start) {
          section = start;
          bodyHeight = null;
        } else if ((Number(block.role.slice(1)) || 1) <= section?.depth) section = null;
        continue;
      }
      if (!section) continue;
      if (block.role === 'P' && (section.listOnly || (section.inferred && bodyHeight && block.height > 1.1 * bodyHeight))) {
        finish();
        section = null;
        continue;
      }
      if ((block.role === 'LBody' || block.role === 'P') && block.key && block.id != null) {
        bodyHeight ??= block.height;
        owner = group;
        current ??= { page: page.number, key: block.key, lines: [], text: '',
          bullet: block.role === 'LBody' && owners.has(block.key) };
        if (current.text.length <= paragraphLimit) {
          const start = current.text.length ? current.text.length + 1 : 0;
          current.text += (start ? ' ' : '') + text;
          current.lines.push({ id: block.id, start, end: current.text.length });
        }
      } else finish();
    }
    finish();
  }
  // Prefer complete items over repeated retellings in a longer summary.
  const selected = choices.filter(item => item.priority);
  const pages = new Set(selected.map(item => item.page));
  const extra = sentences.filter(item => item.priority && (!pages.size || pages.has(item.page)));
  selected.push(...extra, ...choices.filter(item => !item.priority), ...sentences.filter(item => !item.priority));
  selected.length = Math.min(12, selected.length);
  return selected.map(choice => withRaisedLinks(report, choice));
}

export function summaryProgress(choices, decisions = []) {
  const saved = new Map(decisions.map(item => [item.id, item]));
  const rows = choices.filter(item => item.priority > 0).map(source => ({
    source, decision: saved.get(summaryId(source)),
  }));
  // Priority selects the shortlist. Walk that shortlist in document order.
  rows.sort((a, b) => a.source.readingOrder - b.source.readingOrder);
  const remaining = rows.filter(row => !row.decision);
  const held = rows.filter(row => row.decision?.action === 'hold').length;
  return { rows, next: remaining[0]?.source, done: rows.length - remaining.length, held };
}

// Loose retrieval clues only. These groups must never become assertions that
// two actions, populations or measures mean the same thing.
const related = new Map();
for (const group of [
  'evacuation evacuate evacuated evacuees', 'households household',
  'families family', 'receiving receive received got reached', 'payment payments paid disbursed',
  'grant grants funding fund', 'residents resident people population', 'survey surveyed interviewed respondents',
  'fatalities deaths died', 'rose increased grew climbed', 'fell declined decreased dropped',
  'share proportion percentage', 'house houses homes home', 'flood floods flooding',
  'north northern', 'south southern', 'east eastern', 'west western',
  'island islands', 'district districts', 'ward wards', 'alert alerts alerted warning warnings',
  'clinics clinic', 'schools school', 'damage damaged', 'reopened reopening',
]) {
  const variants = group.split(' ');
  for (const word of variants) related.set(word, variants[0]);
}
const skip = new Set('a an is in it was were had has have and or by at of that for the to with this from on as after before during between'.split(' '));
const year = /^(?:19|20)\d\d$/;
// Explicit context is often more useful than repeating the same number.
// Different named periods or places lower the rank, never hide the passage.
const contexts = [
  'north south east west', 'upper lower', 'coastal inland', 'urban rural',
  'spring summer autumn winter', 'first second third fourth',
  'january february march april may june july august september october november december',
  'earthquake cyclone landslide drought wildfire flood tsunami',
].map(group => group.split(' '));

function clues(text) {
  const words = new Set((text.match(claimToken) || []).map(normalizeTerm).filter(word => !skip.has(word)));
  const concepts = new Set([...words].map(word => related.get(word) || word));
  const scopes = contexts.map(group => group.filter(token => concepts.has(token)));
  scopes.push([...words].filter(word => year.test(word)));
  // Mid-sentence capitalised words can be place or programme names.
  scopes.push([...new Set((text.match(/(?<=\s)\p{Lu}\p{Ll}{2,}\b/gu) || []).map(normalizeTerm)
    .filter(word => !skip.has(word) && !contexts.some(group => group.includes(word))))]);
  return { words, concepts, scopes };
}

export function findRelatedPassages(report, input, source = null) {
  const text = source ? source.text : input.trim();
  if (text.length > claimLimit) return { error: `Shorten your search to ${claimLimit} characters or fewer.` };
  const query = clues(text);
  if (query.concepts.size < 2 || ![...query.words].some(word => /\p{L}/u.test(word))) {
    return { error: 'Use a sentence or two distinctive words. For one word or number, switch to ordinary search.' };
  }
  const matches = [];
  let count = 0;
  const pages = source ? report.pages.filter(page => page.number !== source.page) : report.pages;
  // The first pass stores frequencies only for the chosen statement.
  const frequency = new Map([...query.concepts].map(word => [word, 0]));
  let scanned = 0;
  for (const passage of originalPassages(pages, 440, true)) {
    scanned++;
    for (const word of clues(passage.text).concepts) {
      if (frequency.has(word)) frequency.set(word, frequency.get(word) + 1);
    }
  }
  for (const passage of originalPassages(pages, 440, true)) {
    const candidate = clues(passage.text);
    const shared = [...query.concepts].filter(word => candidate.concepts.has(word));
    // A year or an isolated number is too little to recommend a comparison.
    if (shared.length < 2 || !shared.some(word => /\p{L}/u.test(word))) continue;
    const different = query.scopes.some((group, i) => group.length && candidate.scopes[i].length &&
      !group.some(token => candidate.concepts.has(token)));
    const weight = shared.reduce((sum, word) => {
      const rarity = 1 + Math.log((1 + scanned) / (1 + frequency.get(word)));
      return sum + rarity * (/^\d/.test(word) && !year.test(word) ? 0.6 : 1);
    }, 0);
    const anchors = query.scopes.filter(group => group.some(word => candidate.concepts.has(word))).length;
    const score = (weight + 3 * anchors) * (different ? 0.25 : 1);
    count++;
    matches.push({ passage, score });
    matches.sort((a,b) => b.score - a.score || a.passage.passageIndex - b.passage.passageIndex);
    if (matches.length > 4) matches.pop();
  }
  return { query: text, source, related: true, count, terms: [...query.words], matches: matches.map(({ passage }) => withRaisedLinks(report, passage)) };
}
