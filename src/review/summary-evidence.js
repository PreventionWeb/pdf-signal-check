import { originalPassages } from '../engine/topic-retrieval.js';
import { claimLimit, claimToken, normalizeTerm, withRaisedLinks } from './claim-evidence.js';

const heading = /^(?:executive summary|summary|key findings|highlights|abstract)\s*:?$/i;

// Invite review based on what a reader could misunderstand, never on a
// predicted error. Prefer a specific question over a generic number check.
function cue(text) {
  if (/\b(?:caused|led to|resulted in|due to|because of|prevented)\b/i.test(text))
    return [5, 'Does the evidence show a cause, or only a link?'];
  if (/\b(?:more|less|fewer|higher|lower|longer|shorter)\b.{0,80}\bthan\b|\b(?:increased|decreased|fell|rose|grew|declined|doubled)\b/i.test(text))
    return [5, 'Check the direction of change, the groups and the starting point.'];
  if (/\b(?:all|every|none|everyone|nobody|only|always|never)\b/i.test(text))
    return [4, 'Does the evidence cover the whole group described here?'];
  if (/\b(?:will|projected|forecast|estimated|predicted|expected|could|may have)\b/i.test(text))
    return [4, 'Is this an observed result, an estimate or a forecast?'];
  if (/%|\bper\s*cent\b|\b\d+ of \d+\b/i.test(text))
    return [5, 'Check the period and who or what was counted in the total.'];
  if (/\b(?:paid|approved|received|delivered|allocated|pledged|distributed|committed)\b/i.test(text))
    return [4, 'Check what was promised, approved or actually delivered.'];
  if (/\d/.test(text))
    return [2, 'Check the number, unit and date against the source.'];
  return [0, 'Does the rest of the report support this statement?'];
}

export const summaryId = source => JSON.stringify(['summary', source.page, source.key]);

// Keep only complete, bounded items. Some PDFs use a distinct marked-content
// key per line, with the logical structure owner identifying the paragraph.
export function summaryChoices(report) {
  const choices = [];
  if (report.pages.length < 2) return choices;
  for (const page of report.pages) {
    if (!page.blocks?.some(b => /^H[1-6]?$/.test(b.role) && heading.test(b.text?.trim()))) continue;
    const owners = new Map((page.logicalBlocks || []).filter(b => b.key && b.node).map(b => [b.key, b.node]));
    let level = 0, current, owner, subheading = false;
    const finish = () => {
      if (current && current.text.length >= 20 && current.text.length <= claimLimit && /[.!?][”’"']?$/.test(current.text)) {
        const [priority, prompt] = cue(current.text);
        choices.push({ ...current, priority, prompt });
        choices.sort((a, b) => b.priority - a.priority);
        if (choices.length > 12) choices.pop();
      }
      current = null;
    };
    for (const block of page.blocks) {
      const text = block.text?.trim();
      if (!text) continue;
      const group = owners.get(block.key) || block.key;
      if (current && group !== owner) finish();
      if (/^H[1-6]?$/.test(block.role)) {
        finish();
        const depth = Number(block.role.slice(1)) || 1;
        if (heading.test(text)) {
          level = depth;
          subheading = false;
        } else if (depth <= level) level = 0;
        else subheading = true;
        continue;
      }
      if (!level) continue;
      // A subheading may introduce a nested findings list. Do not treat
      // ordinary prose in that subsection as part of the summary.
      if ((block.role === 'LBody' || (!subheading && block.role === 'P')) && block.key && block.id != null) {
        owner = group;
        current ??= { page: page.number, key: block.key, blockIds: [], text: '' };
        if (current.text.length <= claimLimit) {
          current.text += (current.text ? ' ' : '') + text;
          current.blockIds.push(block.id);
        }
      } else finish();
    }
    finish();
  }
  return choices.map(choice => withRaisedLinks(report, choice));
}

export function summaryProgress(choices, decisions = []) {
  const saved = new Map(decisions.map(item => [item.id, item]));
  const rows = choices.filter(item => item.priority > 0).map(source => ({
    source, decision: saved.get(summaryId(source)),
  }));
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
