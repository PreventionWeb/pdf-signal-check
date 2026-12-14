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
const verb = String.raw`\b(increased|rose|grew|climbed|decreased|fell|declined|dropped)`;
const endpoints = new RegExp(String.raw`${verb} from ${percent} to ${percent}(?=[\s.,;]|$)`, 'i');
const change = new RegExp(String.raw`${verb} by (\d{1,3}(?:\.\d{1,3})?)\s*(%|percent\b|per cent\b|percentage points?\b)(?=[\s.,;]|$)`, 'i');
const integer = value => Number(value.replaceAll(',', ''));
const precision = value => 0.5 * 10 ** -(value.split('.')[1]?.length || 0);
const trend = word => /^(increased|rose|grew|climbed)$/i.test(word) ? 1 : -1;
const uncertain = /\b(?:about|around|approximately|roughly|nearly|almost|estimated|projected|predicted|forecast|at least|at most|up to|less than|more than|over|under|between|not|never|might|could|would|if)\b|[<>≤≥~≈]/i;

// Move only explicit quantities. Leave the original sentence in the receipt.
// A comma introduces the measured part, which must immediately govern a verb.
// This excludes "Of 200 homes, 60 people ..." and unrelated numbered groups.
const population = 'residents|households|people|adults|schools|families|participants|children|women|men|communities|municipalities|clinics|shelters|homes|parents|workers|hospitals|villages|grants';
const sampled = 'surveyed|responding|interviewed|sampled';
const predicate = '(?:had|have|has|were|was|are|is|received|reported|completed|opened|reopened|closed|lost|got|used|said|supported|went|lacked|needed|preferred|responded|travelled|returned|remained|evacuated|survived|failed|passed|attended|could)';
const fronted = new RegExp(String.raw`(^|, )(?:of|among) (?:the )?(${count}) ((?:(?:${sampled}) )?(?:${population})(?: (?:${sampled}|awarded|inspected|assessed))?), (\d{1,3}(?:\.\d{1,3})?\s*(?:%|percent|per cent)|${count}) (?=${predicate}\b)`, 'i');
const definiteShare = new RegExp(String.raw`(${percent} of )the (?=(?:${population}) ${predicate}\b)`, 'i');
const postSample = new RegExp(String.raw`\b(${population}) (${sampled}) (?=${predicate}\b)`, 'i');
const sampleScope = new RegExp(String.raw`^(all|${sampled}) (${population})\b`, 'i');
const date = String.raw`(?:${month}|\d{4})`;
const dated = new RegExp(String.raw`${verb} from ${percent} in (${date}) to ${percent} in (${date})(?=[.,;]|$)`, 'i');
const changePeriod = new RegExp(String.raw`(${change.source}) from (${date}) to (${date})(?=[.]?$)`, 'i');
// "The county had 200 schools, of which 60 ..." states both the location
// and denominator. Do not lose either or move dates across unrelated clauses.
const inventory = new RegExp(String.raw`^(?:in (\d{4}), )?(the (?:county|province|district|region|city|municipality|valley|state|country)) (?:had|operated) (${count}) ((?:[a-z-]+ ){0,3}(?:${population}|health posts|centres|centers|stations|bridges|wells))(?: in (\d{4}))?, (?:of which (${count})|and (${count}) of (?:them|these)) (?=${predicate}\b)`, 'i');
const fromPeriod = new RegExp(`^from (${date}) to (${date}), `, 'i');
const leadingPeriod = new RegExp(String.raw`^between (${date}) and (${date}), (.+) (${change.source})(?: relative to (\w+(?: \d{4})?))?\.?$`, 'i');

// Passive availability statements supply the population, both rates and
// both dates. Keep the service description literal, including modifiers.
const available = new RegExp(String.raw`^((?:[a-z-]+ ){0,3}(?:water|electricity|power|sanitation|shelter|transport|internet|healthcare)) was available to ${percent} of (${population}) in (${date}) and ${percent} in (${date})\.?$`, 'i');
const sharedYear = new RegExp(String.raw`between (${month}) and (${month}) (\d{4})\.?$`, 'i');
const months = 'january february march april may june july august september october november december'.split(' ');

function normalizedTrend(text) {
  // March to June 2025 is within one year. Do not guess for cross-year periods.
  text = text.replace(sharedYear, (original, from, to, year) => {
    const start = months.indexOf(from.toLowerCase()), end = months.indexOf(to.toLowerCase());
    return start >= 0 && end > start ? `between ${from} ${year} and ${to} ${year}` : original;
  });
  return text.replace(/^(?:the )?(?:share|proportion|percentage) of /i, 'share of ')
    .replace(/\bwith a (current |updated |valid )?((?:[a-z-]+ ){0,2})(plan|permit|certificate|alarm)\b/i, 'with $1$2$3s');
}

function comparableWording(text) {
  const service = available.exec(text);
  if (service) {
    const [, name, start, group, from, end, to] = service;
    const movement = Number(end) > Number(start) ? 'rose' : 'fell';
    text = `share of ${group} with ${name} ${movement} from ${start}% to ${end}% between ${from} and ${to}`;
  }
  const stock = inventory.exec(text);
  if (stock) {
    const [, early, region, size, group, late, which, them] = stock;
    if ((early && late) || /\b(?:about|only|over|under|of|and|or|not|in|per|million|thousand|billion)\b/i.test(group)) return null;
    const year = early || late;
    text = (year ? `In ${year}, ` : '') + `${which || them} of ${size} ${group} in ${region} ` + text.slice(stock[0].length);
  }
  const moved = fronted.exec(text);
  let total;
  if (moved) {
    total = integer(moved[2]);
    if (!total || !Number.isSafeInteger(total)) return null;
    const value = moved[4];
    const part = /%|cent/i.test(value) ? value + ' of ' : value + ' of ' + moved[2] + ' ';
    text = text.replace(fronted, moved[1] + part + moved[3] + ' ');
  }
  text = text.replace(definiteShare, '$1');
  text = text.replace(postSample, '$2 $1 ');
  text = text.replace(dated, '$1 from $2% to $4% between $3 and $5');
  text = text.replace(changePeriod, '$1 between $5 and $6');
  text = text.replace(fromPeriod, 'between $1 and $2, ');
  const lead = leadingPeriod.exec(text);
  if (lead) {
    const [, start, end, subject, movement, , , , relativeTo] = lead;
    if (relativeTo && relativeTo.toLowerCase() !== start.toLowerCase()) return null;
    text = `${subject} ${movement} between ${start} and ${end}`;
  }
  if (change.test(text) || endpoints.test(text)) text = normalizedTrend(text);
  return { text, total };
}

export function ratePattern({ text, context = '' }) {
  if (!/\d/.test(text)) return null;
  const wording = comparableWording(text);
  if (!wording) return null;
  text = wording.text;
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
  const rate = { key: key('share'), claim: { value, error: precision(match[1]), ...(wording.total ? { denominator: wording.total } : {}) } };
  // A repeated percentage with an explicit switch from a sample to everyone
  // warrants checking representativeness, even when the arithmetic agrees.
  const scope = after.match(sampleScope);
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
    const statedTotal = claim.total ?? claim.denominator;
    if (statedTotal != null && statedTotal !== base.total) return null;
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
