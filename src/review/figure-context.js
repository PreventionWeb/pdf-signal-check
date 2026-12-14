// Local reading prompts only. Keep the modifier attached to its own number,
// especially when a sentence names a total, a subset and a previous year.
const scale = /^\s*(thousand|million|billion|trillion)\b/i;
const forecast = /\b(?:predict(?:s|ed)?|expect(?:s|ed)?|project(?:s|ed)?|forecast(?:s|ed)?|target(?:s|ed)?|planned|aim(?:s|ed)?|would|could|will)\b/i;
const outcome = /\b(?:reached|served|received|covered|installed|delivered|completed|recorded|trained|benefited|warned|protected|actual|observed|was|were)\b/i;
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
    const matches = found.filter(f => f.value === claim.value && f.percent === claim.percent);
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
    const phrase = b.left.split(/,|\band\b/i).at(-1) + ' ' + b.right.split(/,|\b(?:and|against|versus|compared)\b/i)[0];
    if (!forecast.test(query) && outcome.test(query) && forecast.test(phrase)) return {
      title: 'Check the forecast',
      detail: `Is ${label} a prediction or a measured result? Check which number actually occurred.`,
    };
    if (!old.test(query) && found.length > 1 && (old.test(b.left.split(/,|\band\b/i).at(-1)) || /^\s*(?:in|from) the (?:previous|earlier|prior)\b/i.test(b.right) ||
        /\bfrom\s*$/i.test(b.left) && /\bto\s*$/i.test(b.right) && /\b(?:revised|updated|edition)\b/i.test(sentence))) return {
      title: 'Check the edition',
      detail: `Is ${label} an earlier figure? Confirm the current value before publishing.`,
    };
    if (whole.test(query) && found.some(f => +f.value > +claim.value && f.percent === claim.percent) &&
        /\b(?:alone|only|out of|including|subset|accounted for)\b/i.test(sentence) &&
        !/\b(?:alone|only|out of|subset)\b/i.test(query)) return {
      title: 'Check the group',
      detail: `Does ${label} describe a smaller group or the whole population in the claim?`,
    };
  }
  return null;
}
