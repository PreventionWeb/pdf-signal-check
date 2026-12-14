// A fallback for pages without structure tags. Recover only the column
// directly beneath a prominent heading. Never alter the report's own tags.
const position = block => block?.quad?.[0] || [];

export function openingColumn(blocks, index) {
  const title = blocks[index], first = blocks[index + 1];
  const [x, y] = position(title), [left, top] = position(first);
  const size = first?.height;
  if (!(size > 0 && title.height >= 1.2 * size && Math.abs(x - left) <= size &&
      y > top && y - top <= title.height * 2.5)) return [];

  const output = [{ ...title, role: 'H1' }];
  let previous, key, interrupted = false;
  for (const block of blocks.slice(index + 1)) {
    if (!block.text?.trim()) continue;
    const [start, baseline] = position(block);
    if (!Number.isFinite(start) || !Number.isFinite(baseline) || block.id == null) break;
    const drop = previous ? position(previous)[1] - baseline : 0;
    // A raised reference can change a count (32 followed by note 2).
    // Do not suggest that paragraph as verbatim evidence.
    if (previous && block.height < size * .8 && Math.abs(drop) < size) {
      if (/[.!?]$/.test(previous.text.trim())) continue;
      interrupted = true;
      while (output.at(-1)?.key === key) output.pop();
      continue;
    }
    const sameLine = Math.abs(drop) < size * .25;
    if (block.height < size * .8 || block.height > size * 1.15 || drop < -size * .25 ||
        drop > size * 3 || (!sameLine && Math.abs(start - left) > size) ||
        (sameLine && previous && !(Math.abs(start - previous.quad[1]?.[0]) <= size * 1.5))) break;
    if (!previous || drop > size * 1.75) {
      key = 'column-' + block.id;
      interrupted = false;
    }
    if (!interrupted) output.push({ ...block, role: 'P', key });
    previous = block;
  }
  return output;
}

// Search windows sometimes cut a sentence in half. Only join consecutive
// hits on untagged pages, stopping at a change of column, spacing or type.
export function crossingParagraph(page, before, after, carriesNumber) {
  const blocks = page.blocks;
  const cut = blocks.findIndex(b => b.id === after.blockIds[0]);
  if (cut < 1 || blocks[cut - 1].id !== before.blockIds.at(-1)) return null;
  const first = blocks[cut], size = first.height;
  if (!size || first.role || /[.!?]$/.test(blocks[cut - 1].text.trim())) return null;
  const connected = (a, b) => {
    if (!a || !b || a.role || b.role || !a.quad || !b.quad) return false;
    const drop = position(a)[1] - position(b)[1];
    return drop > size * .8 && drop < size * 1.75 &&
      Math.abs(position(a)[0] - position(b)[0]) < size &&
      Math.abs(a.height - size) < size * .15 && Math.abs(b.height - size) < size * .15;
  };
  if (!connected(blocks[cut - 1], first)) return null;
  let start = cut - 1, end = cut;
  while (cut - start < before.blockIds.length && connected(blocks[start - 1], blocks[start])) start--;
  while (end - cut + 1 < after.blockIds.length && connected(blocks[end], blocks[end + 1])) end++;
  const lines = blocks.slice(start, end + 1);
  if (!lines.slice(0, cut - start).some(b => carriesNumber(b.text)) ||
      !lines.slice(cut - start).some(b => carriesNumber(b.text))) return null;
  const text = lines.map(b => b.text.trim()).join(' ');
  if (text.length > 440 || !/^[A-Z]/.test(text) || !/[.!?]$/.test(text)) return null;
  return { page: page.number, blockIds: lines.map(b => b.id), text };
}

// Keep a short continuation with its match when a fixed search window
// cuts off the end of a sentence. Never bridge a table, column or heading.
export function finishExcerpt(page, passage) {
  if (passage.displayText || /[.!?]$/.test(passage.text.trim())) return passage;
  const last = page.blocks.findIndex(b => b.id === passage.blockIds.at(-1));
  const tail = page.blocks[last];
  if (tail?.role !== 'P' || !tail.height || !passage.text.endsWith(tail.text.trim())) return passage;
  const [left, baseline] = position(tail);
  let y = baseline, text = passage.text;
  const blockIds = [...passage.blockIds];
  for (const b of page.blocks.slice(last + 1, last + 4)) {
    const [x, next] = position(b);
    if (b.role !== 'P' || b.id == null || !b.text?.trim() || !(
      Math.abs(left - x) < tail.height && Math.abs(tail.height - b.height) < tail.height * .15 &&
      y - next > tail.height * .8 && y - next < tail.height * 1.75)) break;
    y = next;
    text += ' ' + b.text.trim();
    if (text.length > 600) break;
    blockIds.push(b.id);
    if (/[.!?]$/.test(text)) return { ...passage, text, blockIds };
  }
  return passage;
}
