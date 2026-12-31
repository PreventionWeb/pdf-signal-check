const common = { dtype: 'q8', device: 'wasm', normalize: true, prefix: '', dimensions: 384, calibrated: false };
const MULTILINGUAL = Object.freeze('sq ar az bn bg ca zh hr cs da nl en et fi fr ka de el he hi hu is id it ja kk km ko lv lt ms mr no fa pl pt ro ru sr sk sl es sw sv tl te th tr uk ur uz vi'.split(' '));
export const SEMANTIC_MODELS = Object.freeze([
  Object.freeze({ ...common, key: 'minilm', label: 'MiniLM · compact English', id: 'Xenova/all-MiniLM-L6-v2',
    revision: '751bff37182d3f1213fa05d7196b954e230abad9', pooling: 'mean', maxTokens: 256,
    language: 'English', languages: ['en'], graphBytes: 22972370, tokenizerBytes: 711661,
    tradeoff: 'Smallest shipped download; English-only screening with short context.',
    thresholds: { titleLow: 0.35, titleHigh: 0.75, topicLow: 0.20, topicHigh: 0.45, factHigh: 0.88 },
    // Texts per job, sized for browser WASM speed.
    budget: { facts: 300, figures: 80, contents: 24, sections: 40 } }),
  Object.freeze({ ...common, key: 'granite-r2', label: 'Granite R2 · multilingual',
    id: 'onnx-community/granite-embedding-97m-multilingual-r2-ONNX',
    revision: '536a9f241cb3f02a9c5995a1e708c784bd274859', pooling: 'cls', maxTokens: 512,
    language: '52 explicitly supported languages', languages: MULTILINGUAL,
    graphBytes: 97858099, tokenizerBytes: 25301671,
    tradeoff: 'About 123 MB model/tokenizer; multilingual comparison, more memory and first-load time. Application uses 512 tokens, not the full 32K context.',
    thresholds: { titleLow: 0.50, titleHigh: 0.90, topicLow: 0.45, topicHigh: 0.80, factHigh: 0.95 },
    budget: { facts: 160, figures: 24, contents: 12, sections: 20 } }),
  // The full-precision graph already carries a compressed vocabulary table; its authors do not recommend the smaller exports.
  Object.freeze({ ...common, key: 'bekko-a8m', label: 'Bekko a8m · multilingual', id: 'hotchpotch/bekko-embedding-v1-a8m',
    revision: 'c721113d59a1d91b447450324f51c4b3332c924a', pooling: 'mean', dtype: 'fp32', maxTokens: 512,
    language: '52 languages, with uneven quality', languages: MULTILINGUAL,
    graphBytes: 130099079, tokenizerBytes: 34363442,
    tradeoff: 'About 164 MB model/tokenizer; faster multilingual comparison than Granite with a larger download. Application uses 512 tokens, not the full 8K context.',
    // Scores run far lower than Granite's, so its cut-offs cannot be reused. See evaluation/bekko-thresholds and heading-placement.
    thresholds: { titleLow: 0.37, titleHigh: 0.58, topicLow: 0.13, topicHigh: 0.53, metadataLow: 0.20, metadataHigh: 0.38, factHigh: 0.86, sectionGain: 0.30 },
    budget: { facts: 160, figures: 24, contents: 12, sections: 60 } }),
]);
/** The one text model offered for new checks. Others stay registered so earlier reports and evaluations remain readable. */
export const DEFAULT_MODEL = 'bekko-a8m';
export function getSemanticModel(key = 'minilm') {
  const model = SEMANTIC_MODELS.find(m => m.key === key);
  if (!model) throw new Error(`Unknown semantic model: ${key}`);
  return model;
}
export function supportsLanguage(model, language) {
  if (typeof language !== 'string' || !language.trim()) return false;
  let canonical;
  try { canonical = Intl.getCanonicalLocales(language)[0]; } catch { return false; }
  const primary = canonical.split('-')[0].toLowerCase();
  return model.languages.includes(primary) || (model.languages.includes('no') && ['nb','nn'].includes(primary));
}

/** An explicit screening assumption never replaces a declaration in the PDF. */
export function resolveScreeningLanguage(declaredLanguage, languageAssumption = null) {
  const missing = declaredLanguage == null || (typeof declaredLanguage === 'string' && !declaredLanguage.trim());
  if (languageAssumption != null && (languageAssumption !== 'en' || !missing)) {
    throw new Error('English may be assumed for screening only when the PDF language is missing.');
  }
  return {
    declared: declaredLanguage ?? null,
    screening: languageAssumption || declaredLanguage || null,
    source: languageAssumption ? 'user-assumption' : 'pdf-declaration',
  };
}
