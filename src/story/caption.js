// Captions mark key words as [word|colour], supporting purple, teal, coral and red.
export const TONES = ['purple', 'teal', 'coral', 'red'];

/** "Does [everyone|purple] understand it?" → text with coloured, bold key words. */
export function parseCaption(caption) {
  return String(caption).split(/(\[[^\]]+\])/).filter(Boolean).map(part => {
    const match = part.match(/^\[([^|\]]+)\|?([a-z]*)\]$/);
    return match ? { text: match[1], tone: TONES.includes(match[2]) ? match[2] : 'purple' } : { text: part };
  });
}
export const plainCaption = caption => parseCaption(caption).map(part => part.text).join('');

const splitLongClause = (text, maxChars = 92) => {
  if (text.length <= maxChars) return [text];
  const mid = Math.floor(text.length / 2);
  let best = -1, bestDist = Infinity;
  for (const match of text.matchAll(/(?:[,;:]\s+|\s+[—–-]\s+)/g)) {
    const pos = match.index + match[0].length;
    if (pos < 24 || text.length - pos < 20) continue;
    const dist = Math.abs(pos - mid);
    if (dist < bestDist) { best = pos; bestDist = dist; }
  }
  for (const match of text.matchAll(/\s+(?:and|but|or|while|before|because|so)\s+/gi)) {
    const pos = match.index;
    if (pos < 24 || text.length - pos < 20) continue;
    const dist = Math.abs(pos - mid);
    if (dist < bestDist) { best = pos; bestDist = dist; }
  }
  if (best < 0) {
    for (const match of text.matchAll(/\s+/g)) {
      const pos = match.index + match[0].length;
      if (pos < 20 || text.length - pos < 16) continue;
      const dist = Math.abs(pos - mid);
      if (dist < bestDist) { best = pos; bestDist = dist; }
    }
  }
  if (best < 0) return [text];
  const left = text.slice(0, best).trim(), right = text.slice(best).trim();
  return [...splitLongClause(left, maxChars), ...splitLongClause(right, maxChars)];
};

/**
 * Split scene narration into timed closed-caption cues across the scene's spoken window.
 * @param {string} text
 * @param {{ leadInMs?: number, durationMs?: number, holdMs?: number, maxChars?: number }} [options]
 */
export function subtitleCues(text, { leadInMs = 0, durationMs = 0, holdMs = 300, maxChars = 92 } = {}) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const sentences = cleaned.split(/(?<=[.!?…]["”’')\]]*)\s+/).filter(Boolean);
  const chunks = sentences.flatMap(sentence => splitLongClause(sentence, maxChars));
  if (!chunks.length) return [];

  const totalDuration = Math.max(400, Number(durationMs) || chunks.length * 3000);
  const startWindow = Math.min(Math.max(0, Number(leadInMs) || 0), Math.max(0, totalDuration - 800));
  const endWindow = Math.max(startWindow + 400, totalDuration - Math.max(0, Number(holdMs) || 0));
  const span = endWindow - startWindow;
  const weights = chunks.map(chunk => Math.max(12, chunk.length) + (/[.!?…]["”’')\]]*$/.test(chunk) ? 8 : 2));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  let cursor = startWindow;
  return chunks.map((chunk, index) => {
    const start = index === 0 ? 0 : cursor;
    cursor += (weights[index] / totalWeight) * span;
    const end = index === chunks.length - 1 ? Infinity : cursor;
    return { text: chunk, start, end };
  });
}

export function subtitleAt(cues, localMs) {
  if (!cues?.length) return '';
  const t = Math.max(0, Number(localMs) || 0);
  for (let i = cues.length - 1; i >= 0; i--) {
    if (t >= cues[i].start) return cues[i].text;
  }
  return cues[0].text;
}
