// A separate, user-requested handoff. No change to the captured report or its fix list.
export function claimQuestion(file, query, passages, question = '', source = null) {
  return [
    'Author review — ' + file.name,
    ...(source ? [`Summary to verify from PDF page ${source.page}`, source.displayText || source.text] : query ? ['Draft wording or search terms supplied by the editor', query] : ['Compare these two passages suggested by AI. Their figures may describe different things.']),
    ...(question.trim() ? ['Editor’s question', question.trim()] : []),
    'Please check the original pages, including footnotes, tables and surrounding text. Do these passages refer to the same group, period and measure? Verify the wording and figures against the source records before publishing.',
    'Supporting evidence only — excerpts may start or end mid-sentence. A match does not establish accuracy or an error.',
    ...passages.map(p => [`Supporting excerpt from PDF page ${p.page}`, p.context && `Context — ${p.context}`, p.displayText || p.text].filter(Boolean).join('\n')),
  ].join('\n\n');
}
