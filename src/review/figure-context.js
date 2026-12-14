// Local reading prompts only. Keep the modifier attached to its own number,
// especially when a sentence names a total, a subset and a previous year.
const scale = /^\s*(thousand|million|billion|trillion)\b/i;
const forecast = /\b(?:predict(?:s|ed)?|expect(?:s|ed)?|project(?:s|ed)?|forecast(?:s|ed)?|target(?:s|ed)?|planned|aim(?:s|ed)?|would|could|will)\b/i;
const outcome = /\b(?:reached|served|received|covered|installed|delivered|completed|recorded|trained|benefited|warned|protected|actual|observed|saved|avoided|reduced|produced|generated|collected|supplied|was|were)\b/i;
const old = /\b(?:previous|earlier|prior|original|last year|old|superseded|outdated)\b/i;
const whole = /\b(?:total|overall|entire|all|district|national|nationwide|country|region|province|across|coastwide)\b/i;

function local(text, number) {
  const before = text.slice(0, number.index);
  const after = text.slice(number.index + number.raw.length);
  // A different numeral ends the phrase. Do not borrow qualifiers from it.
  const left = before.split(/[;:]|\b(?:but|while|whereas)\b|\d/i).at(-1).slice(-65);
  const right = after.split(/[;:]|\b(?:but|while|whereas)\b|\d/i)[0].slice(0,65);
  return { left, right, scale: scale.exec(after)?.[1].toLowerCase() };
}

// Compare decimal strings exactly, without rounding away a small discrepancy.
// Limit this cue to a single unsigned amount with an explicit shared unit.
function scaledAmount(text, number) {
  if (number.percent || /[−+–$€£¥-]\s*$/.test(text.slice(0, number.index))) return;
  const after = text.slice(number.index + number.raw.length);
  const name = scale.exec(after);
  if (!name) return;
  const unit = /^\s+([a-z]+)\b/i.exec(after.slice(name[0].length))?.[1].toLowerCase();
  if (!unit) return;
  const power = { thousand:3, million:6, billion:9, trillion:12 }[name[1].toLowerCase()];
  const [whole, fraction = ''] = number.value.split('.');
  const digits = (whole + fraction).replace(/^0+/, '');
  if (!digits) return;
  return { unit, digits: digits.replace(/0+$/, ''), exponent: digits.length + power - fraction.length,
    label: number.label + ' ' + name[1] };
}

export function compareScales(query, wanted, best) {
  if (wanted.length !== 1 || best.found.length !== 1 || best.overlap < 2) return null;
  const a = scaledAmount(query, wanted[0]);
  const b = scaledAmount(best.sentence, best.found[0]);
  if (!a || !b || a.unit !== b.unit || a.digits !== b.digits) return null;
  if (a.exponent !== b.exponent) {
    if (best.overlap < 3 || Math.abs(a.exponent - b.exponent) > 3) return null;
    return {
      title: 'Check the scale', suggest: true,
      detail: `Compare ${a.label} with ${b.label}. The amounts differ by a factor of ${10 ** Math.abs(a.exponent - b.exponent)}. Check the decimal point and unit.`,
    };
  }
  return {
    title: 'Same amount after conversion',
    detail: `${a.label} equals ${b.label}. Check that the unit, group and period also match.`,
  };
}

const month = /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/g;

function periodHint(query, sentence, label) {
  const claimed = query.match(month), range = [...sentence.matchAll(month)];
  if (claimed?.length !== 1 || range.length !== 2 || !range.some(m => m[0] === claimed[0])) return null;
  const [start, end] = range;
  const between = sentence.slice(start.index + start[0].length, end.index);
  if (!/^\s*(?:through|to|until|[-–—])\s*$/i.test(between) ||
      !/\b(?:in|during|for)\s*$/i.test(query.slice(0, query.indexOf(claimed[0]))) ||
      /\b(?:monthly|each month|per month|every month)\b/i.test(sentence)) return null;
  return {
    title: 'Check the period',
    detail: `Does ${label} cover ${claimed[0]} alone or the full period from ${start[0]} to ${end[0]}?`,
  };
}

// Explain arithmetic only. The order of numbers in prose does not establish
// which group is larger, or whether the direction of change is correct.
export function differenceHint(query, wanted, best) {
  const { found, sentence, overlap } = best;
  if (overlap < 2 || found.length !== 2 || wanted.length > 2 ||
      [...found, ...wanted].some(f => !/^\d{1,12}$/.test(f.value)) ||
      /[−+–-]\s*\d|\b(?:thousand|million|billion|trillion)\b/i.test(query + ' ' + sentence)) return null;
  const [a, b] = found;
  if (a.points || b.points || a.percent !== b.percent) return null;
  const difference = Math.abs(Number(a.value) - Number(b.value));
  const amount = wanted.find(f => {
    const after = query.slice(f.index + f.raw.length);
    return a.percent ? /^\s*percentage points?\b/i.test(after) :
      !f.percent && !f.points && (/^\s+(?:[a-z]+\s+)?(?:more|fewer|less|higher|lower)\b/i.test(after) ||
        /\b(?:increased|decreased|fell|rose|grew|dropped) by\s*$/i.test(query.slice(0, f.index)));
  });
  if (!amount || wanted.some(f => f !== amount && !best.sameFormat.includes(f))) return null;
  const unit = a.percent ? (difference === 1 ? ' percentage point' : ' percentage points') : '';
  return {
    title: 'Compare the difference',
    detail: `${a.label} and ${b.label} differ by ${difference}${unit}. Check that the units, groups and direction agree with the claim.`,
  };
}

function differentCoverage(claim, match, query, sentence, found) {
  if (!claim.percent || !/\b(?:across the|nationwide|coastwide|overall|countrywide|nationally)\b/i.test(query)) return false;
  const broad = /^\s*(?:%|per\s*cent)\s+(?:nationwide|coastwide|overall|countrywide|nationally)\b/i;
  return found.some(other => other !== match && other.percent &&
    broad.test(sentence.slice(other.index + other.raw.length)));
}

function attachedYear(text, number) {
  const before = text.slice(0, number.index);
  const after = text.slice(number.index + number.raw.length);
  const suffix = /^[^\d;:]{0,40}?\b(?:in|for|during|by)\s+((?:19|20)\d\d)\b/i.exec(after);
  const prefix = /\b((?:19|20)\d\d)\b[^\d;:]{0,50}$/.exec(before);
  // A range or a second clause needs the reader's judgement.
  if (suffix && !/\b(?:and|but|from|while|whereas)\b/i.test(suffix[0])) return suffix[1];
  if (prefix && !/\b(?:and|but|while|whereas)\b/i.test(prefix[0])) return prefix[1];
}

export function figureContext(query, wanted, years, best) {
  if (!best.overlap) return null;
  const { sentence, found } = best;
  for (const claim of best.sameFormat) {
    const matches = found.filter(f => f.value === claim.value && f.percent === claim.percent && f.points === claim.points);
    if (matches.length !== 1 || wanted.filter(f => f.value === claim.value).length !== 1) continue;
    const match = matches[0], a = local(query, claim), b = local(sentence, match);
    const label = claim.label;
    if (a.scale && b.scale && a.scale !== b.scale) return {
      title: 'Check the scale',
      detail: `The claim says ${label} ${a.scale}. This sentence says ${match.label} ${b.scale}. Check the unit and amount.`,
    };
    if (years.length === 1 && best.years.length > 1) {
      const other = attachedYear(sentence, match);
      if (other && other !== years[0]) return {
        title: 'Check the year',
        detail: `The claim uses ${years[0]}. Does ${label} belong to ${other} instead?`,
      };
    }
    if (wanted.length !== 1) continue;
    if (found.length === 1) {
      const period = periodHint(query, sentence, label);
      if (period) return period;
    }
    const phrase = b.left.split(/,|\band\b/i).at(-1) + ' ' + b.right.split(/,|\b(?:and|against|versus|compared)\b/i)[0];
    if (!forecast.test(query) && outcome.test(query) && forecast.test(phrase)) return {
      title: 'Check the forecast',
      detail: `Is ${label} a forecast or a measured result? Ask for the actual figure or describe it as a forecast.`,
    };
    if (!old.test(query) && found.length > 1 && (old.test(b.left.split(/,|\band\b/i).at(-1)) || /^\s*(?:in|from) the (?:previous|earlier|prior)\b/i.test(b.right) ||
        /\bfrom\s*$/i.test(b.left) && /\bto\s*$/i.test(b.right) && /\b(?:revised|updated|edition)\b/i.test(sentence))) return {
      title: 'Check the edition',
      detail: `Is ${label} an earlier figure? Confirm the current value before publishing.`,
    };
    const subset = whole.test(query) && found.some(f => +f.value > +claim.value && f.percent === claim.percent) &&
        /\b(?:alone|only|out of|including|subset|accounted for)\b/i.test(sentence) &&
        !/\b(?:alone|only|out of|subset)\b/i.test(query);
    if (subset || differentCoverage(claim, match, query, sentence, found)) return {
      title: 'Check the group',
      detail: `Does ${label} apply to the whole group? Ask the author to confirm who was counted and name that group in the summary.`,
    };
  }
  return null;
}

// Require the same following words as well as a single adjacent digit swap.
// Otherwise counts for two different measures may look like a transcription error.
export function swappedDigits(query, wanted, best) {
  if (wanted.length !== 1 || best.found.length !== 1 || best.overlap < 2) return null;
  const [a] = wanted, [b] = best.found;
  if (a.points || b.points || a.percent !== b.percent || !/^\d{2,9}$/.test(a.value) ||
      a.value.length !== b.value.length) return null;
  const i = [...a.value].findIndex((digit, index) => b.value[index] !== digit);
  if (i < 0 || i + 1 >= a.value.length ||
      a.value[i] !== b.value[i+1] || a.value[i+1] !== b.value[i] ||
      a.value.slice(i+2) !== b.value.slice(i+2)) return null;
  const phrase = (text, f) => /^\s*%?\s+([a-z]+\s+[a-z]+\s+[a-z]+)\b/i
    .exec(text.slice(f.index + f.raw.length))?.[1].toLowerCase();
  const subject = phrase(query, a);
  if (!subject || subject !== phrase(best.sentence, b)) return null;
  return { title: 'Different figures', suggest: true,
    detail: `Compare ${a.label} with ${b.label}. Two digits have switched places. Check the original source before changing either figure.` };
}
