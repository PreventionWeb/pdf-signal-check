/**
 * "Same fact, different numbers": sentences that state a quantity, and pairs that measure the same thing differently.
 * Rules pick candidate sentences and screen differing quantities against bounded source scope; optional
 * embeddings screen relatedness, not measurement identity. Years alone never count as a different number.
 */
export const FACT_LIMITS = Object.freeze({ minCharacters: 40, maxCharacters: 320, maxPairs: 6, maxPairVisits: 50_000, maxPairChecks: 50_000, maxVectorOperations: 20_000_000 });

import { wordingPattern } from './wording.js';
import { scopedCounts } from './scoped-counts.js';
import { hasSummaryForm, qualificationPattern } from './summary-qualifiers.js';
import { ratePattern, compareRates } from './reported-rates.js';
import { readQuantities, scopedQuantities, comparableQuantities, hasRange } from './facts-scope.js';

const CITATION = /\bet al\b|\bibid\b|\bdoi\b|https?:|www\.|\bvol\.|\bpp?\.\s*\d|isbn|issn|\(\s*(?:19|20)\d{2}[a-z]?\s*\)|,\s*(?:19|20)\d{2}[a-z]?\.?$/i;
const CAPTION = /^\s*(figure|fig\.|table|box|map|chart|graph|source|sources|note|notes)\b/i;
const LEADERS = /[._·…]{4,}|\s\d{1,3}$/;
/** Public receipts retain the original value/unit shape; internal parsing also keeps offsets and scale. */
export function quantities(text) {
  return readQuantities(text).map(({ value, unit }) => ({ value, unit }));
}

/** Sentences stating a quantity, outside references, captions and contents lines. */
export function factCandidates(sentencesByPage, limits = FACT_LIMITS, includeRates = false) {
  const candidates = [];
  for (const { page, sentences } of sentencesByPage) for (const sentence of sentences) {
    const text = sentence.text;
    if (text.length < limits.minCharacters || text.length > limits.maxCharacters || CITATION.test(text) || CAPTION.test(text) || LEADERS.test(text)) continue;
    const stated = quantities(text);
    if (stated.length || (includeRates && (ratePattern(sentence) || hasSummaryForm(sentence) || scopedCounts(sentence).length))) candidates.push({ page, text, blockIds: sentence.blockIds, quantities: stated, ...(sentence.context ? { context: sentence.context } : {}) });
  }
  return candidates;
}


/** Context is source evidence, not a model-generated interpretation; keep the measured sentence verbatim. */
export function factEmbeddingText(fact) {
  return fact.context ? `${fact.text}\nContext: ${fact.context.slice(0, 480)}` : fact.text;
}
/**
 * Candidate numerical disagreements, grounded in bounded source scope. This is a flag-only
 * screen, never verification of measurement identity. Original sentences/context are untouched.
 */
export function conflictingValues(a, b) {
  return conflicts(a, scopedQuantities(a), b, scopedQuantities(b));
}
function conflicts(a, qa, b, qb) {
  // Subsets and explicit intervals need richer relation handling than these bounded heuristics.
  if (qa.some(q => q.subset) || qb.some(q => q.subset) || hasRange(a.text) || hasRange(b.text)) return null;
  const differ = [];
  for (const x of qa) for (const y of qb) {
    if (!comparableQuantities(a, x, b, y)) continue;
    const av = x.value * x.scale, bv = y.value * y.scale;
    if (av === bv) continue;
    // Repeated values in either source are restatements, not evidence of a discrepancy.
    if (qb.some(q => q.value * q.scale === av && comparableQuantities(a, x, b, q))
      || qa.some(q => q.value * q.scale === bv && comparableQuantities(a, q, b, y))) continue;
    const sameScale = x.scale === y.scale && x.unit === y.unit;
    const value = { unit: sameScale ? x.unit : x.dimension, a: sameScale ? x.value : av, b: sameScale ? y.value : bv };
    if (!differ.some(v => v.unit === value.unit && v.a === value.a && v.b === value.b)) differ.push(value);
  }
  return differ.length ? differ.slice(0, 3) : null;
}

const skeleton = text => text.toLowerCase().replace(/\d[\d,.]*/g, '#').replace(/[^\p{L}#]+/gu, ' ').trim();
/** Each selection owns parsed scopes; neither source candidates nor receipts are mutated. */
function selection(candidates, limits) {
  const bounds = { ...FACT_LIMITS, ...limits }, cache = new Map();
  const coverage = { candidates: candidates.length, totalPairs: candidates.length * (candidates.length - 1) / 2,
    pairVisits: 0, pairChecks: 0, similarityChecks: 0, vectorOperations: 0, capped: false, reason: null };
  const stop = reason => { coverage.capped = true; coverage.reason = reason; };
  const parsed = fact => {
    if (!cache.has(fact)) cache.set(fact, scopedQuantities(fact));
    return cache.get(fact);
  };
  const check = (a, b) => {
    coverage.pairChecks++;
    return conflicts(a, parsed(a), b, parsed(b));
  };
  return { bounds, coverage, stop, check, parsed };
}

/** Array API retained for consumers that only need flags; detailed API records incomplete work. */
export function identicalWordingPairs(candidates, limits = FACT_LIMITS) {
  return identicalWordingSelection(candidates, limits).pairs;
}

/** Keep this narrower reference selector available for evaluation against the original baseline. */
export function identicalWordingSelection(candidates, limits = FACT_LIMITS) {
  return groupedSelection(candidates, limits, fact => ({ fact, key: skeleton(fact.text) }));
}

// Only rewrite a measured change, never a rise "to" a level. The key retains every
// other digit (years, district numbers, etc.). No model or generated evidence.
const TREND = /\b(increased|rose|grew|decreased|fell|declined|dropped) by $/i;
const PASSIVE = /^(people|households|children) were (affected|displaced|evacuated|injured|killed) by ((?:the )?(?:floods?|flooding|droughts?|earthquakes?|cyclones?|wildfires?|landslides?|tsunamis?))\b/i;

function standardPattern(source, title) {
  // A repeated document title can list several hazards. It is not a local section
  // qualifier. Keep it in the source receipt and retain all other heading paths.
  const context = source.context?.split(' / ').filter(part => part !== title &&
    !/^(?:executive summary|summary|results|key findings|findings)$/i.test(part)).join(' / ');
  const fact = context === source.context ? source : { ...source, context };
  const text = fact.text;
  const [q, extra] = readQuantities(text);
  if (q && !extra && !q.unsafe && !q.subset && !hasRange(text)) {
    const prefix = text.slice(0, q.index), trend = prefix.match(TREND);
    if (trend && trend.index > 0 && q.unit === '%' && q.value > 0 && !/\b(?:not|never|no|without|could|would|may|might|if|projected|forecast|expected)\b/i.test(text)) {
      const subject = prefix.slice(0, trend.index);
      const tail = text.slice(q.end).replace(/^\s+cent\b/i, '');
      const direction = /^(increased|rose|grew)$/i.test(trend[1]) ? 'increase' : 'decrease';
      return { fact: { ...fact, text: subject + 'increased by ' + q.value + '%' + tail },
        key: 'trend:' + (subject + '#' + tail).toLowerCase(), direction };
    }
    // "14,200 people were affected by floods in Delta" -> active voice.
    // The verb, hazard, population and trailing qualifiers must still match.
    if (q.index === 0 && q.scale === 1 && Number.isSafeInteger(q.value)) {
      const rest = text.replace(/^[\d,\s]+/, ''), passive = rest.match(PASSIVE);
      if (passive) {
        const [, population, verb, hazard] = passive;
        const lead = hazard + ' ' + verb + ' ';
        const active = lead + q.value + ' ' + population + rest.slice(passive[0].length);
        return { fact: { ...fact, text: active }, key: countTemplate(active, lead.length), passive: true };
      }
    }
  }
  // Single measurements may coexist with a numeric place, edition or period.
  // Never wildcard these extra identifiers when grouping statements.
  return { fact, key: q && !extra ? countTemplate(text, q.index) : skeleton(text) };
}

function countTemplate(text, start) {
  const rest = text.slice(start).replace(/^((?:US\$|USD|EUR|[$€])?\s*)[\d,\s.]+/, '$1#');
  return 'count:' + (text.slice(0, start) + rest).toLowerCase();
}

export function standardFactSelection(candidates, title, limits = FACT_LIMITS) {
  return groupedSelection(candidates, limits, source => standardPattern(source, title), true);
}

/** Rules preserve group insertion order, then source i/j order; stop as soon as maxPairs is met. */
function groupedSelection(candidates, limits, pattern, includeRates = false) {
  const { bounds, coverage, stop, check, parsed } = selection(candidates, limits), groups = new Map(), pairs = [];
  const wording = new Map(), rates = new Map(), qualifications = new Map(), places = new Map();
  for (const source of candidates) {
    const entry = pattern(source);
    if (source.quantities?.length !== 0 || !includeRates) {
      if (!groups.has(entry.key)) groups.set(entry.key, []);
      groups.get(entry.key).push({ ...entry, source });
    }
    if (includeRates) for (const count of scopedCounts({ text: source.text, context: entry.fact.context })) {
      if (!places.has(count.key)) places.set(count.key, []);
      places.get(count.key).push({ count, source });
    }
    const comparison = includeRates && wordingPattern(source, entry.fact);
    if (comparison) {
      if (!wording.has(comparison.key)) wording.set(comparison.key, []);
      wording.get(comparison.key).push(comparison);
    }
    const qualification = includeRates && qualificationPattern(source, entry.fact);
    if (qualification) {
      if (!qualifications.has(qualification.key)) qualifications.set(qualification.key, []);
      qualifications.get(qualification.key).push(qualification);
    }
    const rate = includeRates && ratePattern({ text: source.text, context: entry.fact.context });
    if (rate) for (const comparison of rate.scope ? [rate, rate.scope] : [rate]) {
      if (!rates.has(comparison.key)) rates.set(comparison.key, []);
      rates.get(comparison.key).push({ rate: comparison, source });
    }
  }
  outer: for (const group of [...groups.values(), ...rates.values(), ...qualifications.values(), ...places.values(), ...wording.values()]) for (let i = 0; i < group.length; i++) for (let j = i + 1; j < group.length; j++) {
    if (pairs.length >= bounds.maxPairs) { stop('result-limit'); break outer; }
    if (coverage.pairVisits >= bounds.maxPairVisits) { stop('pair-visit-limit'); break outer; }
    coverage.pairVisits++;
    const left = group[i], right = group[j], a = left.source, b = right.source;
    if (a.page === b.page) continue;
    if (coverage.pairChecks >= bounds.maxPairChecks) { stop('scope-check-limit'); break outer; }
    if (left.cue) {
      coverage.pairChecks++;
      if (left.cue.positive !== right.cue.positive && !pairs.some(p => p.a === a && p.b === b)) {
        pairs.push({ a, b, method: 'opposed-wording', markers: [left.cue.marker, right.cue.marker], values: [] });
      }
      continue;
    }
    if (left.count) {
      coverage.pairChecks++;
      const x = left.count, y = right.count;
      if (x.value === y.value || (!x.parallel && !y.parallel && x.form === y.form)) continue;
      if (pairs.some(pair => pair.a === a && pair.b === b && (pair.method !== 'scoped-count' || pair.location === x.location))) continue;
      pairs.push({ a, b, method: 'scoped-count', location: x.location,
        values: [{ unit: x.unit, a: x.value, b: y.value }] });
      continue;
    }
    if ('marker' in left) {
      coverage.pairChecks++;
      if (!!left.marker === !!right.marker) continue;
      const marker = left.marker || right.marker;
      if (left.universal && right.universal) {
        pairs.push({ a, b, method: 'all-vs-sample', marker, values: [] });
      } else if (left.measure && right.measure && left.measure.value === right.measure.value && left.measure.unit === right.measure.unit) {
        const { unit, value } = left.measure;
        pairs.push({ a, b, method: 'missing-qualification', marker, values: [{ unit, a: value, b: value }] });
      }
      continue;
    }
    if (left.rate) {
      coverage.pairChecks++;
      const result = compareRates(left.rate, right.rate);
      if (result) pairs.push({ a, b, ...result });
      continue;
    }
    if (left.direction && left.direction !== right.direction) {
      coverage.pairChecks++;
      const [x] = parsed(left.fact), [y] = parsed(right.fact);
      if (x && y && comparableQuantities(left.fact, x, right.fact, y)) {
        pairs.push({ a, b, values: [{ unit: '%', a: x.value, b: y.value }],
          method: 'opposite-trends', directions: [left.direction, right.direction] });
      }
      continue;
    }
    const values = check(left.fact, right.fact);
    if (!values) continue;
    const reworded = left.passive !== right.passive || left.direction && skeleton(a.text) !== skeleton(b.text);
    pairs.push({ a, b, values, ...(reworded ? { method: 'matching-pattern' } : { similarity: 1, method: 'identical-wording' }) });
  }
  return { pairs, coverage };
}

export function similarPairs(candidates, vectors, threshold, limits = FACT_LIMITS) {
  return similarPairSelection(candidates, vectors, threshold, limits).pairs;
}

/** Rank all bounded cosine candidates before scope work, preserving global top scores and stable ties.
 * Defaults cover all 44,850 pairs of the largest shipped 300-fact / 384-dimension workload.
 * Oversized direct callers receive an explicit cap receipt, never a claim of complete screening.
 */
export function similarPairSelection(candidates, vectors, threshold, limits = FACT_LIMITS) {
  const { bounds, coverage, stop, check } = selection(candidates, limits), ranked = [], pairs = [];
  const keys = candidates.map(candidate => skeleton(candidate.text));
  outer: for (let i = 0; i < candidates.length; i++) for (let j = i + 1; j < candidates.length; j++) {
    if (coverage.pairVisits >= bounds.maxPairVisits) { stop('pair-visit-limit'); break outer; }
    coverage.pairVisits++;
    const a = candidates[i], b = candidates[j];
    if (a.page === b.page || keys[i] === keys[j]) continue;
    if (!vectors[i]?.length || vectors[i].length !== vectors[j]?.length) continue;
    if (coverage.vectorOperations + vectors[i].length > bounds.maxVectorOperations) { stop('vector-work-limit'); break outer; }
    coverage.similarityChecks++;
    coverage.vectorOperations += vectors[i].length;
    let similarity = 0;
    for (let k = 0; k < vectors[i].length; k++) similarity += vectors[i][k] * vectors[j][k];
    if (Number.isFinite(similarity) && similarity >= threshold) ranked.push({ a, b, similarity });
  }
  ranked.sort((x, y) => y.similarity - x.similarity);
  for (const { a, b, similarity } of ranked) {
    if (pairs.length >= bounds.maxPairs) { if (!coverage.capped) stop('result-limit'); break; }
    if (coverage.pairChecks >= bounds.maxPairChecks) { if (!coverage.capped) stop('scope-check-limit'); break; }
    const values = check(a, b);
    if (values) pairs.push({ a, b, values, similarity, method: 'embedding-screening' });
  }
  return { pairs, coverage };
}
