// Opposed wording is a prompt to compare sources. Only group automatic
// checks when the rest of each numerical statement and its local scope agree.
const contrasts = [
  ['comparison', /\b(more|less|fewer)\b(?=[^.!?;]{0,80}\bthan\b)/gi, /^(more)$/i],
  ['level', /\b(higher|lower|greater|larger|smaller)\b(?=[^.!?;]{0,80}\bthan\b)/gi, /^(higher|greater|larger)$/i],
  ['duration', /\b(longer|shorter)\b(?=[^.!?;]{0,80}\bthan\b)/gi, /^longer$/i],
  ['balance', /\b(gained|lost)\b/gi, /^gained$/i],
  ['budget', /\b((?:over|above|under|below) budget)\b/gi, /^(over|above)/i],
  ['cause', /\b(caused|associated with|linked to)\b/gi, /^caused$/i],
  ['trend', /\b(increased|decreased|fell|rose|declined|grew|dropped)\b/gi, /^(increased|rose|grew)$/i],
  ['significance', /\b(did not change significantly|not statistically significant|statistically insignificant|statistically significant)\b/gi, /^statistically significant$/i],
  ['certainty', /\b(likely|possible|proven|confirmed)\b(?= (?:cause|explanation|factor)\b)/gi, /^(proven|confirmed)$/i],
  ['measurement', /\b(estimated|measured|an estimate|a direct measurement)\b/gi, /^(measured|a direct measurement)$/i],
];

export function wording(text) {
  if (/\b(?:never|neither|unless|without|would|could|might|if|no)\b|\bnot\b(?! statistically significant| change significantly)/i.test(text)) return null;
  let found = null;
  for (const [kind, pattern, positive] of contrasts) {
    for (const match of text.matchAll(pattern)) {
      if (found) return null;
      const marker = match[0].toLowerCase();
      found = { kind, marker, positive: positive.test(marker),
        template: (text.slice(0, match.index) + '#' + text.slice(match.index + marker.length)).toLowerCase().replace(/\.$/, '') };
    }
  }
  return found;
}

export function wordingPattern(source, fact) {
  if (!source.quantities?.length) return null;
  const cue = wording(source.text);
  if (!cue || cue.kind === 'trend' && fact.text !== source.text) return null;
  return { source, cue, key: JSON.stringify([fact.context || '', cue.kind, cue.template]) };
}
