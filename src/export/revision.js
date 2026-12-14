import { actions } from './designer-handoff.js';

const format = 'pdf-signal-check/revision/1';
export const revisionLimit = 5 * 1024 * 1024;
export const verdicts = ['Not reviewed', 'Verified', 'Needs work', 'Couldn’t verify'];

// Only explicit instructions and attached evidence travel between documents.
// Page geometry, search results and model inputs belong to the earlier PDF.
export function revisionFile(file, hash, items) {
  const excerpt = p => ({ page: p.page, text: p.text });
  return {
    format, original: file.name, sha256: hash || null,
    decisions: items.map(({ action, result, note, target, side, selected }) => ({
      action, note,
      originals: result.pair ? selected.map(excerpt) : result.source ? [excerpt(result.source)] : [{ page: null, text: target.trim() }],
      replaceIndex: action === 'replace' ? (result.pair ? Number(side) - 1 : 0) : null,
      references: result.pair ? [] : selected.map(excerpt),
    })),
  };
}

export function readRevision(text) {
  const data = JSON.parse(text);
  const valid = value => typeof value === 'string' && value.trim().length > 0;
  const passage = p => valid(p?.text) && (p.page === null || (Number.isSafeInteger(p.page) && p.page > 0));
  const decision = d => actions.some(a => a.value === d?.action) && typeof d.note === 'string' &&
    (d.action === 'keep' || valid(d.note)) &&
    Array.isArray(d.originals) && [1, 2].includes(d.originals.length) && d.originals.every(passage) &&
    Array.isArray(d.references) && d.references.length <= 2 && d.references.every(passage) &&
    (d.action === 'replace' ? Number.isInteger(d.replaceIndex) && d.replaceIndex >= 0 && d.replaceIndex < d.originals.length : d.replaceIndex === null);
  if (data?.format !== format || !valid(data.original) ||
      !(data.sha256 === null || (typeof data.sha256 === 'string' && /^[a-f0-9]{64}$/.test(data.sha256))) ||
      !Array.isArray(data.decisions) || !data.decisions.length || !data.decisions.every(decision))
    throw new Error('Invalid revision file');
  return data;
}

export function revisionSummary({ plan, reviews }) {
  const count = value => reviews.filter(r => r?.verdict === value).length;
  const verified = count('Verified'), work = count('Needs work'), uncertain = count('Couldn’t verify');
  const pending = plan.decisions.length - verified - work - uncertain;
  return [
    verified + ' verified',
    work && work + (work === 1 ? ' needs work' : ' need work'),
    uncertain && uncertain + ' unverified',
    pending && pending + ' not reviewed',
  ].filter(Boolean).join(' · ');
}

function locations(pages) {
  if (!pages) return '';
  return pages.length ? 'Wording found on current PDF ' + (pages.length === 1 ? 'page ' : 'pages ') + pages.join(', ') : 'Exact wording not found in current PDF text.';
}

export function revisionNotes(file, { plan, reviews }, hash) {
  return [
    'Revision review — ' + file.name, 'Earlier PDF — ' + plan.original,
    ...(hash && hash === plan.sha256 ? ['Same PDF as the original. No new version was supplied.'] : []),
    revisionSummary({ plan, reviews }),
    'Decisions recorded by the editor. Verify the source pages before publication.',
    ...plan.decisions.map((d, i) => [
      (i + 1) + '. ' + (reviews[i]?.verdict || verdicts[0]),
      ...d.originals.map((p, index) => [
        p.page ? 'Earlier PDF page ' + p.page : 'Draft line or location',
        p.text, locations(reviews[i]?.locations?.originals[index]),
        d.replaceIndex === index && 'Approved replacement — ' + d.note,
        d.replaceIndex === index && locations(reviews[i]?.locations?.replacement),
      ].filter(Boolean).join('\n')),
      d.action === 'hold' && 'Author question — ' + d.note,
      d.action === 'keep' && ('Keep as written. ' + d.note).trim(),
      reviews[i]?.note && 'Editor’s revision note — ' + reviews[i].note,
    ].filter(Boolean).join('\n')),
  ].join('\n\n') + '\n';
}
