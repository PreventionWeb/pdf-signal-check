import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const files = {
  'cases.json': '57084ce7b6f89ca6206bae61a1274ab9363560ad6e84f37ac87723dc271992d6',
  'rates.json': 'ed3bed34a9dc55abc0d2b18b4461c98ca809fa7a249940f4ed33ac3b787084bb',
};
export async function loadCases() {
  const sets = [];
  for (const [file, expected] of Object.entries(files)) {
    const bytes = await readFile(new URL(file, import.meta.url));
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    if (sha256 !== expected) throw Error('Case set changed');
    sets.push({ file, sha256, cases: JSON.parse(bytes) });
  }
  return sets;
}
