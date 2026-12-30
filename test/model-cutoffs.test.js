import { it, expect } from 'vitest';
import { assessSemantic } from '../src/engine/semantic.js';
import { DEFAULT_MODEL, SEMANTIC_MODELS, getSemanticModel, supportsLanguage } from '../src/engine/models.js';

const text = 'Flood preparation helps local responders protect communities with timely warnings and careful planning.';
const input = { metadata: { language: 'en', subject: 'Preparing for floods', keywords: 'floods' }, checks: ['subject', 'keywords', 'sections'],
  openingEvidence: [{ page: 1, text }], sections: [{ heading: { text: 'Local flood warnings', role: 'H2', page: 1 }, body: { page: 1, text, keys: ['a'] } }] };
/** Every query sits at one chosen similarity to the report text. */
const at = score => async texts => texts.map(value => value === text ? [1, 0] : [score, Math.sqrt(1 - score * score)]);

it('judges saved details and headings on their own cut-offs when a model sets both', async () => {
  const { topicHigh, metadataHigh } = getSemanticModel('bekko-a8m').thresholds, between = (topicHigh + metadataHigh) / 2;
  const bekko = await assessSemantic({ ...input, modelId: 'bekko-a8m' }, at(between));
  expect([bekko.subject.status, bekko.keywordItems[0].status, bekko.sectionItems[0].status]).toEqual(['semantically-related', 'semantically-related', 'uncertain']);
  const unrelated = await assessSemantic({ ...input, modelId: 'bekko-a8m' }, at(0.1));
  expect(unrelated.keywordItems[0].status).toBe('suspected-mismatch');
});
it('keeps one topic cut-off for earlier models, so their saved behaviour is unchanged', async () => {
  const granite = await assessSemantic({ ...input, modelId: 'granite-r2' }, at(0.7));
  expect([granite.subject.status, granite.keywordItems[0].status, granite.sectionItems[0].status]).toEqual(['uncertain', 'uncertain', 'uncertain']);
});
it('keeps every cut-off pair in order and the default model multilingual', () => {
  for (const { thresholds: t } of SEMANTIC_MODELS) {
    expect(t.titleLow).toBeLessThan(t.titleHigh); expect(t.topicLow).toBeLessThan(t.topicHigh);
    if (t.metadataLow) expect(t.metadataLow).toBeLessThan(t.metadataHigh);
  }
  for (const language of ['en', 'fr', 'es', 'ru', 'ar', 'zh-Hans', 'nb']) expect(supportsLanguage(getSemanticModel(DEFAULT_MODEL), language)).toBe(true);
});
