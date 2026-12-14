// Only use a shared predicate when each count has its own explicit place.
// Never match a total to a local subset or borrow the other place's figure.
const small = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
const number = String.raw`(?:${small.join('|')}|\d{1,3}(?:,\d{3})+|\d+)`;
const unit = 'people|residents|households|homes|houses|families|schools|clinics|hospitals|shelters|villages|children|bridges|buildings|roads|wells|patients|hygiene kits|food kits|food parcels|tents';
const place = String.raw`(?:the )?[a-z][a-z-]*(?: [a-z][a-z-]*){0,2}`;
const date = String.raw`(?:(?:january|february|march|april|may|june|july|august|september|october|november|december)(?: \d{4})?|\d{4})`;
const time = String.raw`(?:in ${date}|on \d{1,2} ${date})`;
const leadingPlace = new RegExp(`^(in|from) (${place}), `, 'i');
const leadingDate = new RegExp(`^(${time}), `, 'i');
const trailingDate = new RegExp(` (${time})$`, 'i');
const action = 'blocked|cut off|treated|distributed|handed out|reached|assisted|helped|evacuated|displaced|affected|injured|killed|destroyed|damaged|repaired|reopened|closed|flooded|inundated|restored power to|restored electricity to';
const actor = String.raw`(?:the )?(?:[a-z-]+ ){0,2}?[a-z-]+`;
const active = new RegExp(`^(${actor}) (${action}) (.+)$`, 'i');
const passive = new RegExp(`^(${number} (?:${unit}).*?) were (${action}) by (${actor})( (?:in|from) .+)?$`, 'i');
const count = new RegExp(`^(${number}) (${unit})(?: (in|from) (${place}))?$`, 'i');
const shared = new RegExp(`^(${number}) (in|from) (${place})$`, 'i');
const nextClause = new RegExp(`,? and (?:(?:${time}), |${actor} (?:${action}) (?:another )?${number} )`, 'i');
const unsafe = /\b(?:or|not|never|no|if|also|only|another|other|about|over|under|some|estimated|additional|more|total|including|combined|between|each|both|per|since|during|before|after|by|of|from|than|at|in|to)\b/i;
const alternatives = new Map([['cut off', 'blocked'], ['handed out', 'distributed'], ['inundated', 'flooded'], ['restored electricity to', 'restored power to']]);

function readPart(clause, sharedUnit) {
  const full = count.exec(clause);
  const short = !full && sharedUnit && shared.exec(clause);
  if (!full && !short) return null;
  const [, raw, noun, relation, location] = full || [null, short[1], sharedUnit, short[2], short[3]];
  if (location && (unsafe.test(location) || trailingDate.test(clause))) return null;
  const value = /^\d/.test(raw) ? Number(raw.replaceAll(',', '')) : small.indexOf(raw.toLowerCase());
  if (!Number.isSafeInteger(value)) return null;
  return { value, unit: noun.toLowerCase(), relation: relation?.toLowerCase(), location };
}

export function scopedCounts({ text, context }) {
  if (!/\d|\band\b/i.test(text)) return [];
  // A new date or actor with its own verb starts a separate statement.
  // Never carry the first location or predicate across that boundary.
  let body = text.replace(/\.$/, '').split(nextClause, 1)[0];
  const first = leadingDate.exec(body), last = trailingDate.exec(body);
  if (first && last) return [];
  body = body.replace(leadingDate, '').replace(trailingDate, '');
  const front = leadingPlace.exec(body);
  if (front) body = body.slice(front[0].length);
  const reversed = passive.exec(body);
  if (reversed) body = reversed[3] + ' ' + reversed[2] + ' ' + reversed[1] + (reversed[4] || '');
  const match = active.exec(body);
  if (!match || unsafe.test(match[1])) return [];
  const clauses = match[3].split(/,? and /i);
  if (clauses.length > 2 || ((front || last) && clauses.length > 1)) return [];
  const left = readPart(clauses[0] + (front ? ` ${front[1]} ${front[2]}` : ''));
  if (!left) return [];
  const parts = [left];
  if (clauses.length === 2) {
    const right = readPart(clauses[1], left.unit);
    if (!left.location || !right?.location || left.unit !== right.unit ||
        left.relation !== right.relation || left.location.toLowerCase() === right.location.toLowerCase()) return [];
    parts.push(right);
  }
  const verb = match[2].toLowerCase();
  const common = [context || '', match[1], alternatives.get(verb) || verb, (first || last)?.[1]];
  return parts.map(({ value, unit, relation, location }) => ({
    key: JSON.stringify([...common, unit, relation, location]).toLowerCase(),
    value, unit, location, parallel: parts.length === 2,
    form: [!!reversed, !!first, !!front, verb].join('/'),
  }));
}
