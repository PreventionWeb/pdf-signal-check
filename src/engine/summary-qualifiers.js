// A tagged summary repeats a measured statement from results without its
// limitation. Retain all other wording, including dates, units and locations.
const summary = /^(?:executive summary|summary|key findings)$/i;
const results = /^(?:results|findings)$/i;
const conditional = /,? (only if|only when|only during|on days when|provided that|on condition that) .+$/i;
const estimate = /^(?:(?:preliminary )?(?:modelling|modeling|research|analysis|evidence) suggests that )/i;
const modal = /\b(may|might|could) (?=[a-z])(?:have )?/i;
const limit = /\b(at least|at most|up to|as many as|more than|fewer than|less than|approximately|roughly|about) (?=\d)/i;
const hedged = /\b(if|unless|assuming|subject to|not|never|no|potentially|possibly|likely|would|expected|estimated|projected|predicted|forecast|around|nearly|almost|between|over|under)\b|[<>≤≥~≈]/i;

// No implied percentage for "all". Keep qualitative scope separate from
// number parsing and from the model's candidate list.
const entire = /^(?:in \d{4}, )?all (?:(surveyed|interviewed|sampled) )?(residents|households|schools|families|(?:health )?workers|adults|shelters|communities|villages)\b(?: (surveyed|interviewed|sampled)(?= (?:in|had|were|received|completed|reported)\b))?/i;
const extraCount = /(?:^|\s)(\d{1,3}(?:,\d{3})+|\d+) (residents|workers|shelters|clinics|villages|passengers)\b/i;

export function hasSummaryForm({ context, text }) {
  const section = context?.split(' / ').at(-1);
  return (summary.test(section) || results.test(section)) && (entire.test(text) || extraCount.test(text));
}

export function qualificationPattern(source, fact) {
  const section = source.context?.split(' / ').at(-1);
  if (!section || (!summary.test(section) && !results.test(section))) return null;
  if (!source.quantities || source.quantities.length > 1) return null;
  const isSummary = summary.test(section);
  let text = source.text.toLowerCase().replace(/\.$/, '');
  const group = entire.exec(text);
  if (group) {
    const sample = group[1] || group[3];
    if (isSummary ? sample : !sample) return null;
    const wording = text.replace(entire, match => match.replace(/ (?:surveyed|interviewed|sampled)\b/, '')).replace(/^in (\d{4}), (.+)$/, '$2 in $1');
    return { key: JSON.stringify([fact.context || '', wording]), marker: sample, source, universal: true };
  }
  const conditions = text.match(conditional);
  if (conditions) text = text.slice(0, conditions.index);
  let measure = source.quantities[0];
  if (!measure) {
    const count = text.match(extraCount);
    if (!count) return null;
    measure = { value: Number(count[1].replaceAll(',', '')), unit: count[2] };
  }
  if (!Number.isFinite(measure.value)) return null;
  const marker = conditions?.[1] || text.match(limit)?.[1] || text.match(modal)?.[1] || text.match(estimate)?.[0].trim();
  if (isSummary ? marker : !marker) return null;
  text = text.replace(estimate, '').replace(modal, '').replace(limit, '');
  if (hedged.test(text) || !/\d/.test(text)) return null;
  const wording = text.replace(/\b(?:house|accommodate) (?=\d)/, 'accommodate ')
    .replace(/\b(?:prevented|averted) (?=\d)/, 'prevented ');
  const key = JSON.stringify([fact.context || '', wording]);
  return { key, marker, source, measure };
}
