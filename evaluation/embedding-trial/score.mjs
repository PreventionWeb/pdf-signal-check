/** Threshold-free scoring of one model's vectors against labels that come from the documents' own structure. */
const dot = (a, b) => { let sum = 0; for (let i = 0; i < a.length; i++) sum += a[i] * b[i]; return sum; };
const mean = values => values.reduce((a, b) => a + b, 0) / values.length, round = value => Math.round(value * 1000) / 1000;
const auc = (positive, negative) => { let wins = 0; for (const p of positive) for (const n of negative) wins += p > n ? 1 : p === n ? 0.5 : 0; return wins / positive.length / negative.length; };
export function roles(input) {
  const query = [...input.headings.map(item => item.heading), ...input.claims.map(item => item.good), ...input.evidence.map(item => item.claim)];
  const document = [...input.headings.map(item => item.body), ...input.passages.map(item => item.text), ...input.evidence.flatMap(item => [item.evidence, item.distractor])];
  const same = Object.values(input.sendai).flatMap(paragraphs => Object.values(paragraphs));
  return { query: [...new Set(query)], document: [...new Set(document)], same: [...new Set(same)] };
}
export function score(input, vectors) {
  const lookup = Object.fromEntries(Object.entries(roles(input)).map(([role, texts]) => { const index = new Map(texts.map((text, i) => [text, i])); return [role, text => vectors[role][index.get(text)]]; }));
  const docs = [...new Set(input.headings.map(item => item.doc))], perDoc = docs.map(doc => {
    const items = input.headings.filter(item => item.doc === doc), own = [], swapped = []; let first = 0;
    for (const item of items) {
      const scores = items.map(other => dot(lookup.query(item.heading), lookup.document(other.body))), at = items.indexOf(item);
      own.push(scores[at]); const others = scores.filter((_, i) => i !== at); swapped.push(...others); if (others.every(value => value < scores[at])) first++;
    }
    return { doc, language: items[0].language, sections: items.length, first, own, swapped };
  });
  // Choose the cut-off on the other documents (at most 5% of correct headings flagged), then apply it to this one.
  // Translations of the EU strategy count as one document, so a cut-off is never tuned on the text it is tested on.
  const family = doc => doc.replace(/-[A-Z]{2}\.pdf$/, '');
  let flagged = 0, caught = 0, totalOwn = 0, totalSwapped = 0;
  for (const test of perDoc) {
    const pool = perDoc.filter(item => family(item.doc) !== family(test.doc)).flatMap(item => item.own).sort((a, b) => a - b), cut = pool[Math.floor(pool.length * 0.05)];
    flagged += test.own.filter(value => value < cut).length; totalOwn += test.own.length;
    caught += test.swapped.filter(value => value < cut).length; totalSwapped += test.swapped.length;
  }
  const own = perDoc.flatMap(item => item.own), swapped = perDoc.flatMap(item => item.swapped);
  const languages = Object.keys(input.sendai).filter(language => language !== 'en'), numbers = Object.keys(input.sendai.en);
  const sendai = Object.fromEntries(languages.map(language => [language, numbers.filter(n => {
    const query = lookup.same(input.sendai.en[n]), scores = numbers.map(other => dot(query, lookup.same(input.sendai[language][other]))); return Math.max(...scores) === scores[numbers.indexOf(n)];
  }).length]));
  const ranks = input.claims.map(claim => {
    const token = new RegExp(`(?<![0-9.])${claim.anchor.replace(/[% ,]/g, '').replace('.', '\\.')}(?![0-9]|[.][0-9])`), query = lookup.query(claim.good);
    return input.passages.filter(item => item.doc === claim.doc).map(item => ({ item, value: dot(query, lookup.document(item.text)) })).sort((a, b) => b.value - a.value)
      .findIndex(({ item }) => item.page === claim.page && token.test(item.text.replace(/(?<=\d),(?=\d)/g, ''))) + 1;
  });
  return {
    headings: { sections: own.length, ownRankedFirst: perDoc.reduce((sum, item) => sum + item.first, 0), separation: round(auc(own, swapped)), correctFlagged: round(flagged / totalOwn), swappedCaught: round(caught / totalSwapped),
      ownMean: round(mean(own)), swappedMean: round(mean(swapped)), byDocument: perDoc.map(({ doc, language, sections, first, own, swapped }) => ({ doc: doc.replace(/^.*\//, ''), language, sections, first, separation: round(auc(own, swapped)) })) },
    sendai: { of: numbers.length, ...sendai, total: Object.values(sendai).reduce((a, b) => a + b, 0) },
    claims: { of: ranks.length, first: ranks.filter(rank => rank === 1).length, withinFour: ranks.filter(rank => rank > 0 && rank <= 4).length, ranks },
    evidence: { of: input.evidence.length, evidenceBeatsLookalike: input.evidence.filter(item => dot(lookup.query(item.claim), lookup.document(item.evidence)) > dot(lookup.query(item.claim), lookup.document(item.distractor))).length },
  };
}
