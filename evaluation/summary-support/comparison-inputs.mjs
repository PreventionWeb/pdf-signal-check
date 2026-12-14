import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const files = ['cases', 'rates', 'editor-pairs', 'editor-confirm', 'editor-final', 'paraphrases', 'paraphrase-validation', 'evidence-fresh'];
export const examples = files.flatMap(set => {
  const bytes = readFileSync(new URL(set + '.json', import.meta.url));
  if (set === 'evidence-fresh' && createHash('sha256').update(bytes).digest('hex') !== 'f80ed7cae4cf65df82a9fa01f197f80fbe6621c5ead7cb965964969dd604fb50') throw Error('Fresh cases changed');
  return JSON.parse(bytes).map(row => ({ ...row, set }));
});

export const inputs = examples.flatMap(({ set, id, claim, evidence, distractor }) => [
  { set, id, claim, evidence },
  ...(distractor ? [{ set: 'distractor', id, claim, evidence: distractor }] : []),
]);
