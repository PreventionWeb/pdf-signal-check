/**
 * Compare explicit counts or endpoints with a reported summary. Match the rest
 * of the sentence and retained scope literally. Never infer a missing base.
 */
const count = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)`;
const percent = String.raw`(\d{1,3}(?:\.\d{1,3})?)\s*(?:%|percent\b|per cent\b)`;
// "38 of the district's 80 clinics" and "38% of the district's 80 clinics"
// name the same total. Keep the owner and total in the comparison key.
const namedTotal = new RegExp(String.raw`\b(${count})(%?) of (the (?:[a-z]+['’]s )?|[a-z]+['’]s )(${count}) (?=[a-z])`, 'i');
const month = String.raw`(?:January|February|March|April|May|June|July|August|September|October|November|December)(?: \d{4})?`;
const period = new RegExp(String.raw`\bbetween (?:${month}|\d{4}) and (?:${month}|\d{4})\b|\bover the (?:year|month|quarter|period|term)\b`, 'gi');
const fraction = new RegExp(String.raw`(\b${count}) (?:out )?of (${count}) (?=[a-z])`, 'i');
const universal = new RegExp(String.raw`\ball (${count}) (?=[a-z])`, 'i');
const share = new RegExp(String.raw`${percent} of (?=[a-z])`, 'i');
const verb = String.raw`\b(increased|rose|grew|decreased|fell|declined|dropped)`;
const endpoints = new RegExp(String.raw`${verb} from ${percent} to ${percent}(?=[\s.,;]|$)`, 'i');
const change = new RegExp(String.raw`${verb} by (\d{1,3}(?:\.\d{1,3})?)\s*(%|percent\b|per cent\b|percentage points?\b)(?=[\s.,;]|$)`, 'i');
const integer = value => Number(value.replaceAll(',', ''));
const precision = value => 0.5 * 10 ** -(value.split('.')[1]?.length || 0);
const trend = word => /^(increased|rose|grew)$/i.test(word) ? 1 : -1;
const uncertain = /\b(?:about|around|approximately|roughly|nearly|almost|estimated|projected|predicted|forecast|at least|at most|up to|less than|more than|over|under|between|not|never|might|could|would|if)\b|[<>≤≥~≈]/i;

export function ratePattern({ text, context = '' }) {
  if (!/\d/.test(text)) return null;
  const pattern = [endpoints, change, namedTotal, fraction, universal, share].find(rule => rule.test(text));
  if (!pattern) return null;
  const match = pattern.exec(text);
  const before = text.slice(0, match.index), after = text.slice(match.index + match[0].length);
  // The key still includes dates. Do not mistake a shared reporting period for a range of values.
  const qualifiers = (before + ' ' + after).replace(period, ' ');
  const approximateScope = pattern === share && /^(?:all|surveyed|responding|interviewed|sampled) /i.test(after);
  const exactOnly = approximateScope ? qualifiers.replace(/\b(?:about|nearly|roughly|approximately)\b/gi, '') : qualifiers;
  if (uncertain.test(context) || uncertain.test(exactOnly)) return null;
  // Exclude partial numbers, signed inputs, ranges, rates and compound statements.
  if ((before && !/\s$/.test(before)) || /[+−–\-/]\s*$/.test(before) || /[%;]|\b(?:and|or|while|but|whereas|per)\b/i.test(qualifiers)) return null;
  const key = family => JSON.stringify([family, context, before.toLowerCase(), after.toLowerCase().replace(/\.$/, '')]);
  if (pattern === endpoints) {
    const start = Number(match[2]), end = Number(match[3]);
    if (start > 100 || end > 100 || Math.sign(end - start) !== trend(match[1])) return null;
    return { key: key('trend'), base: { start, end, startError: precision(match[2]), endError: precision(match[3]) } };
  }
  if (pattern === change) {
    return { key: key('trend'), claim: { value: trend(match[1]) * Number(match[2]), error: precision(match[2]), points: /^percentage/i.test(match[3]) } };
  }
  if (pattern === namedTotal) {
    const part = integer(match[1]), total = integer(match[4]);
    if (!total || !Number.isSafeInteger(total)) return null;
    const namedKey = key(`named:${match[3].toLowerCase()}:${total}`);
    if (match[2]) return part <= 100 ? { key: namedKey, claim: { value: part, error: 0.5 } } : null;
    return part <= total ? { key: namedKey, base: { part, total } } : null;
  }
  if (pattern === fraction) {
    const part = integer(match[1]), total = integer(match[2]);
    if (!total || part > total || !Number.isSafeInteger(total)) return null;
    return { key: key('share'), base: { part, total } };
  }
  if (pattern === universal) {
    const total = integer(match[1]);
    return total && Number.isSafeInteger(total) ? { key: key('share'), claim: { total, value: 100, error: 0 } } : null;
  }
  const value = Number(match[1]);
  if (value > 100) return null;
  const rate = { key: key('share'), claim: { value, error: precision(match[1]) } };
  // A repeated percentage with an explicit switch from a sample to everyone
  // warrants checking representativeness, even when the arithmetic agrees.
  const scope = after.match(/^(all|surveyed|interviewed|sampled|responding) (residents|households|people|adults|schools|families|participants|children|women|men|communities|municipalities)\b/i);
  if (scope) {
    const qualifier = scope[1].toLowerCase();
    const scopeKey = JSON.stringify(['scope', context, before.toLowerCase(), value, after.slice(qualifier.length).toLowerCase().replace(/\.$/, '')]);
    rate.scope = { key: scopeKey, qualifier, population: scope[2].toLowerCase(), value };
  }
  return uncertain.test(qualifiers) ? (rate.scope || null) : rate;
}

// Allow the stated precision on both sides, including rounded starting and ending rates.
export function compareRates(left, right) {
  if (left.qualifier) {
    if ((left.qualifier === 'all') === (right.qualifier === 'all')) return null;
    return { method: 'different-populations', population: left.population,
      sample: left.qualifier === 'all' ? right.qualifier : left.qualifier,
      values: [{ unit: '%', a: left.value, b: right.value }] };
  }
  const base = left.base || right.base, claim = left.claim || right.claim;
  if (!base || !claim) return null;
  let calculated;
  if ('part' in base) {
    if (claim.total && claim.total !== base.total) return null;
    calculated = 100 * base.part / base.total;
    if (Math.abs(calculated - claim.value) <= claim.error + 1e-9) return null;
  } else {
    const { start, end, startError, endError } = base;
    if (!claim.points && start <= startError) return null;
    const delta = (a, b) => claim.points ? b - a : 100 * (b - a) / a;
    const low = delta(start + startError, end - endError);
    const high = delta(start - startError, end + endError);
    if (claim.value + claim.error >= low - 1e-9 && claim.value - claim.error <= high + 1e-9) return null;
    calculated = delta(start, end);
  }
  const unit = claim.points ? 'percentage-points' : '%';
  return { method: 'reported-rate', calculation: { base, claim, calculated, claimSide: left.claim ? 'a' : 'b' },
    values: [{ unit, a: left.claim ? claim.value : calculated, b: left.claim ? calculated : claim.value }] };
}
