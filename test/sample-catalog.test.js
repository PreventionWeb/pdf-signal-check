import { readdir, readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { samples as choices } from '../src/app/sample-choices.js';

it('offers each catalogued PDF exactly once and ships every choice', async () => {
  const directory = new URL('../public/samples/', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('manifest.json', directory), 'utf8'));
  const ids = choices.map(choice => choice.id).sort();
  expect(ids).toHaveLength(8);
  expect(new Set(ids).size).toBe(ids.length);
  const titlesById = samples => Object.fromEntries(samples.map(({ id, title }) => [id, title]));
  expect(titlesById(choices)).toEqual(titlesById(manifest.samples));
  expect(manifest.samples.map(sample => sample.id).sort()).toEqual(ids);
  for (const sample of manifest.samples) expect(sample.file).toBe(sample.id + '.pdf');
  expect((await readdir(directory)).filter(file => file.endsWith('.pdf')).sort())
    .toEqual(ids.map(id => id + '.pdf'));
});
