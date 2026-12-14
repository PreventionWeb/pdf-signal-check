const sections = [
  ['hold', 'Hold for the author', 'Question for the author'],
  ['replace', 'Use approved wording', 'Approved replacement'],
  ['keep', 'Keep as written', 'Editor’s note'],
];

export const actions = sections.map(([value, label]) => ({ value, label }));

export function orderedDecisions(items) {
  return sections.flatMap(([value]) => items.filter(item => item.action === value));
}

// The editor chooses each decision. Never promote a search hit to an instruction.
export function designerHandoff(file, decisions) {
  const groups = sections.map(([action, title, caption]) => ({
    action, title, caption, items: decisions.filter(item => item.action === action),
  }));
  const lines = [
    'Editorial handoff for design', file.name,
    groups.map(({title, items}) => title + ' (' + items.length + ')').join('  ·  '),
    'Decisions are numbered by action. Find each line by its quoted wording on the page shown.',
    'These decisions cover only the listed claims. Check the original pages for context. Supporting excerpts are references and may be incomplete.',
  ];
  if (groups[0].items.length) lines.push('Wait for the author to confirm held claims before changing them. Return the revised proof to the editor before publication.');
  let index = 0;
  for (const {title, caption, items} of groups) {
    if (!items.length) continue;
    lines.push(title.toUpperCase());
    for (const {result, target, note, selected} of items) {
      const { source } = result;
      lines.push([
        [++index + '. ' + (source ? 'Summary on PDF page ' + source.page : result.pair ? 'Compared passages' : 'Draft line or location'),
          source ? source.displayText || source.text : target.trim()].join('\n'),
        note.trim() && [caption, note.trim()].join('\n'),
        ...selected.map((p, i) => [
          result.pair ? 'Excerpt ' + (i + 1) + ' from PDF page ' + p.page : 'Supporting excerpt from PDF page ' + p.page,
          p.displayText || p.text, p.context && 'Context in the PDF — ' + p.context,
        ].filter(Boolean).join('\n')),
        !selected.length && 'No supporting excerpt attached.',
      ].filter(Boolean).join('\n\n'));
    }
  }
  return lines.join('\n\n') + '\n';
}
