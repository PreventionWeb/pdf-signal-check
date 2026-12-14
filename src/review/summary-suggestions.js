import { editorSearch } from './editor-search.js';

// Limit the extra local copy and repeated searches. Manual review remains
// available regardless of document size or worker support.
export function suggestionInput(report, choices) {
  const sources = choices.filter(s => s.priority && /[0-9]/.test(s.text) && !s.displayText);
  if (!sources.length || !report.analysisComplete) return null;
  let characters = 0, blocks = 0;
  for (const page of report.pages) {
    blocks += page.blocks?.length || 0;
    if (blocks > 30000) return null;
    for (const b of page.blocks || []) {
      characters += b.text?.length || 0;
      if (characters > 1500000) return null;
    }
  }
  // Keep the search fields only. Raised links need their original geometry.
  const pages = report.pages.map(({number, blocks = []}) => ({
    number, blocks: blocks.map(({id, key, role, text, height, quad}) => ({id, key, role, text, height, quad})),
  }));
  return { pages, sources };
}

export function summarySuggestions({ pages, sources }) {
  const suggestions = [];
  for (const source of sources) {
    const result = editorSearch({ pages }, '', source);
    const top = result.matches?.[0];
    if (!top?.guidance?.suggest || top.widerContext || top.displayText) continue;
    const page = pages.find(p => p.number === top.page);
    const ids = new Set(top.blockIds);
    if (page.blocks.some(b => ids.has(b.id) && ['Figure','TD','TH'].includes(b.role))) continue;
    suggestions.push(result);
  }
  return suggestions;
}
