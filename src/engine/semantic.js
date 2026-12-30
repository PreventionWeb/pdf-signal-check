import { selectTopicEvidence } from './topic-retrieval.js';
import { similarPairSelection, factEmbeddingText } from './facts.js';
import { betterPlace, headingCleaner, placeableHeadings, sectionRuns } from './section-fit.js';
import { headingEvidenceBlocks, evidenceBoundsByKey } from './heading-evidence.js';
import { compareTitles, normalizeTitle, publicationCandidates } from './titles.js';

import { getSemanticModel, supportsLanguage, resolveScreeningLanguage } from './models.js';
export const SEMANTIC_LIMITS = Object.freeze({ titleCandidates: 8, excerptCount: 6,
  excerptCharacters: 800, metadataCharacters: 350, keywordCount: 12, sectionCount: 6, sectionMargin: 0.15, titleLow: 0.35, titleHigh: 0.75,
  topicLow: 0.20, topicHigh: 0.45 });
const uncertain = reason => ({ status: 'uncertain', reason, evidence: [] });
const words = text => normalizeTitle(text).match(/[\p{L}\p{N}]+/gu) || [];


export function prepareSemanticInput(input) {
  const metadata = input.metadata || { infoTitle: input.title, language: input.language };
  const candidates = publicationCandidates(input.candidates || []).filter((c, i, all) =>
    all.findIndex(x => normalizeTitle(x.text) === normalizeTitle(c.text)) === i).slice(0, SEMANTIC_LIMITS.titleCandidates);
  // Preserve geometry references while grouping adjacent opening blocks into bounded excerpts.
  const opening = (input.openingEvidence || []).filter(e => [1, 2].includes(e.page) && typeof e.text === 'string' && e.text.trim());
  const excerpts = [];
  for (const block of opening.slice(0, 100)) {
    let excerpt = excerpts.at(-1);
    if (!excerpt || excerpt.page !== block.page || excerpt.text.length + block.text.length + 1 > SEMANTIC_LIMITS.excerptCharacters) {
      if (excerpts.length >= SEMANTIC_LIMITS.excerptCount) break;
      excerpt = { page: block.page, source: 'opening excerpt', text: '', blockIds: [], keys: [] }; excerpts.push(excerpt);
    }
    const text = block.text.slice(0, SEMANTIC_LIMITS.excerptCharacters);
    excerpt.text += `${excerpt.text ? ' ' : ''}${text}`;
    if (block.blockId != null || block.id != null) excerpt.blockIds.push(block.blockId ?? block.id);
    if (block.key) excerpt.keys.push(block.key);
  }
  return { metadata, candidates, excerpts: excerpts.filter(e => e.text.length >= 80),
    deterministicTitle: input.deterministicTitle };
}

function identityWarnings(metadata, candidates, deterministicTitle) {
  const rule = compareTitles(metadata, candidates);
  const warnings = [];
  for (const result of [rule, deterministicTitle]) {
    if (result?.status === 'suspected-mismatch' && !warnings.includes(result.reason)) warnings.push(result.reason);
  }
  const title = rule.title;
  if (!title) return warnings;
  for (const candidate of candidates) {
    const a = words(title), b = words(candidate.text);
    const common = a.filter(w => b.includes(w)).length / Math.max(a.length, b.length, 1);
    const nums = s => (s.match(/\b\d+[A-Za-z]?\b/g) || []).join('|');
    if (common >= 0.5 && nums(title) && nums(candidate.text) && nums(title) !== nums(candidate.text)) {
      warnings.push('A closely worded title candidate has different numbers, years, or edition identifiers.');
    }
  }
  return [...new Set(warnings)];
}
const cosine = (a, b) => {
  if (!Array.isArray(a) || !Array.isArray(b) || !a.length || a.length !== b.length) throw new Error('Invalid embedding dimensions.');
  const dot = a.reduce((n, x, i) => n + x * b[i], 0);
  const norm = Math.sqrt(a.reduce((n, x) => n + x * x, 0) * b.reduce((n, x) => n + x * x, 0));
  if (!Number.isFinite(dot) || !Number.isFinite(norm) || !norm) throw new Error('Invalid embedding values.');
  return Math.max(-1, Math.min(1, dot / norm));
};


/**
 * Each tagged heading with the text that follows it, across the whole document. Lines that belong to the same heading tag
 * (a heading wrapped over two lines) are one heading, so "at scale" is never compared on its own.
 */
export function sectionEvidence(pages = []) {
  const sections = [], clean = headingCleaner(pages);
  let current = null;
  const close = () => { if (current?.body.text.length >= 80) sections.push(current); current = null; };
  for (const page of pages) {
    const bounds = evidenceBoundsByKey(page);
    for (const block of headingEvidenceBlocks(page)) {
      if (/^H[1-6]?$/.test(block.role || '')) {
        // Same owning tag is one heading; separate tags join only through safe geometry in headingEvidenceBlocks.
        if (current && !current.body.text && (current.heading.node && current.heading.node === block.node)) {
          current.heading = { ...current.heading, text: `${current.heading.text} ${block.text}`.replace(/\s+/g, ' ').trim(),
            keys: [...current.heading.keys, ...(block.key ? [block.key] : [])] };
          continue;
        }
        close();
        current = { heading: { ...block, page: page.number, keys: block.keys || (block.key ? [block.key] : []) },
          body: { page: page.number, text: '', keys: [], source: 'following tagged section text' } };
      } else if (current && block.text?.trim() && current.body.text.length < 800 && page.number === current.heading.page) {
        const owners = current.heading.keys.map(key => bounds.get(key)).filter(Boolean), body = bounds.get(block.key);
        if (owners.length && body && !owners.some(h => Math.min(h.right, body.right) > Math.max(h.x, body.x))) { close(); continue; }
        current.body.text += `${current.body.text ? ' ' : ''}${block.text}`;
        if (block.key) current.body.keys.push(block.key);
        current.body.text = current.body.text.slice(0, 800);
      }
    }
    close();
  }
  for (const { heading } of sections) { const modelText = clean(heading.text); if (modelText !== heading.text) heading.modelText = modelText; }
  return sections;
}

/** Shared preparation for the pre-download offer and actual inference. No worker or model assets. */
export function prepareSemanticWork(input) {
  const model = getSemanticModel(input.modelId);
  const limits = { ...SEMANTIC_LIMITS, ...model.thresholds };
  const { metadata, candidates, excerpts, deterministicTitle } = prepareSemanticInput(input);
  const languageContext = resolveScreeningLanguage(metadata.language, input.languageAssumption);
  const checks = [...new Set(input.checks || ['title','subject','keywords','sections'])];
  const allowed = ['title','subject','keywords','sections'];
  if (checks.some(c => !allowed.includes(c))) throw new Error('Unknown semantic check requested.');
  const requested = field => checks.includes(field);
  const rules = compareTitles(metadata, candidates);
  const warnings = identityWarnings(metadata, candidates, deterministicTitle);
  const result = { schemaVersion: 2, model, languageContext, requireInference: input.requireInference === true, thresholds: model.thresholds, limits, requestedChecks: checks,
    assessedAt: new Date().toISOString(), inferencePerformed: false, embeddedTextCount: 0,
    inferenceProvenance: [], skippedChecks: [], keywordItems: [], sectionItems: [], nameItems: [], figureItems: [], contentItems: [], factPairs: [],
    figureCoverage: { candidates: (input.figures || []).length, evaluated: 0, skipped: (input.figures || []).length },
    contentCoverage: { candidates: (input.contents || []).length, evaluated: 0, skipped: (input.contents || []).length },
    title: uncertain('No credible cover or first-page title evidence.'),
    subject: uncertain('No subject metadata or sufficient opening text.'),
    keywords: uncertain('No delimited keywords or sufficient opening text.'),
    sections: uncertain('No sufficiently specific tagged headings with bounded following text.'), ranked: [],
    note: 'Experimental local hybrid screening. Deterministic identity rules remain independent. Model-specific thresholds are provisional; cosine scores are not probabilities or comparable confidence across models. Related text does not establish identity or change compliance.' };
  for (const field of allowed) if (!requested(field)) { result[field] = { ...uncertain('This check was not requested.'), method: 'not-requested', inferencePerformed: false }; result.skippedChecks.push(field); }
  if (!checks.length) {
    result.notRun = { code: 'no-checks-requested', reason: 'No AI checks were selected; accompanying consistency comparisons did not run.', checks: [] };
    return { result };
  }
  const titleSettled = requested('title') && (warnings.length || rules.status === 'match');
  if (titleSettled) result.title = { status: warnings.length ? 'suspected-mismatch' : 'match',
    reason: warnings.length ? warnings.join(' ') : rules.reason, evidence: warnings.length ? candidates : candidates.filter(c => normalizeTitle(c.text) === normalizeTitle(rules.title)),
    identityWarnings: warnings, method: 'deterministic-rules', inferencePerformed: false };
  if (!supportsLanguage(model, languageContext.screening)) {
    for (const field of allowed) if (requested(field) && !(field === 'title' && titleSettled)) result[field] = {
      ...uncertain(`The declared language is missing or outside ${model.label}'s explicit language coverage. No language detection or multilingual accuracy guarantee is provided.`), method: 'unsupported-language', inferencePerformed: false };
    result.notRun = { code: "unsupported-language", reason: "The document language is missing or unsupported by the selected model.", checks: [] };
    return { result };
  }
  const texts = [], indices = new Map();
  const add = text => { if (!indices.has(text)) { indices.set(text,texts.length); texts.push(text); } return indices.get(text); };
  const tasks = [];
  const addTask = (field, query, evidence, extra = {}) => {
    if (!query?.trim() || query.length > limits.metadataCharacters || !evidence.length) return;
    tasks.push({ field, query, queryIndex: add(query), evidence: evidence.map(e => ({...e, embeddingIndex: add(e.text)})), ...extra });
  };
  if (requested('title') && words(rules.title || '').length >= 2 && (!titleSettled || input.requireInference)) addTask(titleSettled ? 'title-support' : 'title',rules.title,candidates);
  const topicTask = (field, query, extra = {}) => {
    const selected = input.documentEvidence && query?.trim() ? selectTopicEvidence(query, input.documentEvidence, excerpts) : { evidence: excerpts, receipt: null };
    addTask(field, query, selected.evidence, { ...extra, retrieval: selected.receipt });
  };
  // Titles the PDF writes differently in different places, which the consistency rules could not classify.
  if (requested('title')) for (const pair of (input.names || []).slice(0, 8)) {
    if (typeof pair?.id === 'string' && words(pair.left || '').length >= 2 && words(pair.right || '').length >= 2)
      addTask('name', pair.left, [{ text: pair.right, source: 'other title' }], { nameId: pair.id });
  }
  // Flag-only comparisons, bounded per model so browser inference stays responsive.
  const budget = model.budget || { facts: 0, figures: 0, contents: 0 };
  for (const figure of (input.figures || []).slice(0, budget.figures))
    if (words(figure.alt || '').length >= 2 && figure.caption?.trim()) addTask('figure', figure.alt.slice(0, limits.metadataCharacters), [{ text: figure.caption, source: 'caption' }], { figureId: figure.id });
  for (const entry of (input.contents || []).slice(0, budget.contents))
    if (words(entry.entry || '').length >= 2 && entry.headings?.length) addTask('contents', entry.entry, entry.headings.slice(0, 8).map(text => ({ text, source: 'heading on the expected page' })), { contentsId: entry.id });
  // Spread the sentence budget across the document so a summary and a later chapter can both be compared.
  const allFacts = input.facts || [];
  const facts = allFacts.length <= budget.facts ? allFacts : Array.from({ length: budget.facts }, (_, i) => allFacts[Math.floor(i * allFacts.length / budget.facts)]);
  const factIndices = facts.length >= 2 && new Set(facts.map(fact => fact.page)).size >= 2 ? facts.map(fact => add(factEmbeddingText(fact))) : [];
  result.factCoverage = { candidates: allFacts.length, compared: factIndices.length, selectedCandidates: facts.length,
    skippedCandidates: allFacts.length - factIndices.length, factBudget: budget.facts,
    selectionReason: !factIndices.length && allFacts.length ? 'insufficient-cross-page-candidates' : allFacts.length > facts.length ? 'model-fact-budget' : null };
  if (requested('subject')) topicTask('subject',metadata.subject);
  const rawKeywords = typeof metadata.keywords === 'string' ? metadata.keywords.split(/[,;\n]/).map(s=>s.trim()).filter(Boolean) : [];
  const keywordTerms = [...new Set(rawKeywords)];
  const selectedKeywords = keywordTerms.slice(0,limits.keywordCount);
  result.keywordCoverage = { totalTerms: keywordTerms.length, evaluatedTerms: 0, skippedTerms: Math.max(0,keywordTerms.length-limits.keywordCount),
    delimitation: /[,;\n]/.test(metadata.keywords || '') ? 'explicit separators' : 'undelimited metadata treated as one phrase' };
  if (requested('keywords')) for (const keyword of selectedKeywords) topicTask('keyword',keyword,{keyword});
  const availableSections = input.sections || sectionEvidence(input.pages);
  // Spread across the document, like the sentence budget, so later chapters are compared too.
  const sectionBudget = budget.sections ?? limits.sectionCount;
  const sections = availableSections.length <= sectionBudget ? availableSections
    : limits.sectionGain ? sectionRuns(availableSections, sectionBudget)
    : Array.from({ length: sectionBudget }, (_, i) => availableSections[Math.floor(i * availableSections.length / sectionBudget)]);
  result.sectionCoverage = { suppliedPairs: availableSections.length, evaluatedPairs: 0, skippedPairs: availableSections.length };
  const placeable = limits.sectionGain ? placeableHeadings(availableSections, rules.title || '') : () => true;
  if (requested('sections')) for (const section of sections) {
    const h = section.heading, body = section.body, query = (limits.sectionGain && h?.modelText) || h?.text;
    if (!h || h.headingFragment || !body || typeof h.text !== 'string' || typeof body.text !== 'string' || !/^H[1-6]?$/.test(h.role || '') || h.page !== body.page || !body.keys?.length || body.text?.length < 80 || words(query || '').length < 2) continue;
    if (/^(executive overview|introduction|conclusion|summary|references|results|discussion|methods)$/i.test(query.trim()) || !placeable(section)) continue;
    addTask('section',query,[{...body,text:body.text.slice(0,800)}],{heading:h,position:availableSections.indexOf(section)});
  }
  if (!tasks.length && !factIndices.length) {
    const queryReason = (query, evidence, missing) => !query?.trim() ? missing : query.length > limits.metadataCharacters
      ? `The metadata value exceeds the ${limits.metadataCharacters}-character screening limit.`
      : !evidence.length ? 'No sufficient opening-page text was recovered for comparison.' : 'No eligible comparison was prepared.';
    result.notRun = { code: 'no-comparable-inputs', reason: 'None of the selected checks had enough comparable input to run the AI model.', checks: checks.map(check => ({ check,
      reason: check === 'title' ? titleSettled && !input.requireInference ? 'Title identity was settled by deterministic rules; model inference was not requested for this comparison.' : !rules.title ? 'The PDF has no title metadata to compare.' : words(rules.title).length < 2 ? 'The metadata title is too short for AI comparison.' : queryReason(rules.title, candidates, 'No title metadata was found.')
        : check === 'subject' ? queryReason(metadata.subject, excerpts, 'The PDF has no subject description in its metadata.')
        : check === 'keywords' ? !keywordTerms.length ? 'The PDF has no keyword metadata to compare.' : !excerpts.length ? 'No sufficient opening-page text was recovered for keyword comparison.' : 'No keyword fits the bounded screening limits.'
        : 'No eligible tagged heading and following text were recovered. Generic or very short headings cannot be screened.'
    })) };
  }
  return { result, model, limits, tasks, texts, facts, factIndices, availableSections, keywordTerms, allowed };
}

/** embed(texts, model) returns vectors or {vectors, provenance}. Policy is separate from inference. */
export async function assessSemantic(input, embed) {
  const work = prepareSemanticWork(input);
  const { result } = work;
  if (!work.texts) return { ...result, assessment: result.title };
  const { model, limits, tasks, texts, facts, factIndices, availableSections, keywordTerms, allowed } = work;
  const requested = field => result.requestedChecks.includes(field);
  if (tasks.length || factIndices.length) {
    const embedded = await embed(texts,model);
    const vectors = Array.isArray(embedded) ? embedded : embedded.vectors;
    if (!Array.isArray(vectors) || vectors.length !== texts.length) throw new Error('The model returned incomplete embeddings.');
    result.inferencePerformed = true; result.embeddedTextCount = texts.length;
    result.inferenceProvenance = Array.isArray(embedded.provenance) ? embedded.provenance : [];
    if (factIndices.length) {
      const sentence = ({ page, text, blockIds, context }) => ({ page, text, blockIds, ...(context ? { context } : {}) });
      const selected = similarPairSelection(facts, factIndices.map(i => vectors[i]), limits.factHigh);
      result.factCoverage = { ...result.factCoverage, ...selected.coverage, candidates: result.factCoverage.candidates, selectedCandidates: facts.length };
      result.factPairs = selected.pairs.map(pair => ({ a: sentence(pair.a), b: sentence(pair.b), values: pair.values, similarity: pair.similarity, method: 'embedding-screening', inferencePerformed: true }));
    }
    for (const task of tasks) {
      const evidence = task.evidence.map(e => ({...e, similarity:cosine(vectors[task.queryIndex],vectors[e.embeddingIndex]),
        modelInput:result.inferenceProvenance[e.embeddingIndex] || null})).sort((a,b)=>b.similarity-a.similarity);
      const best = evidence[0].similarity;
      const titleLike = task.field.startsWith('title') || ['name', 'figure', 'contents'].includes(task.field);
      // A wrong heading still shares its report's vocabulary; a wrong keyword usually does not. A model may set cut-offs for each.
      const saved = ['subject', 'keyword'].includes(task.field);
      const low = titleLike ? limits.titleLow : (saved && limits.metadataLow) || limits.topicLow;
      const high = titleLike ? limits.titleHigh : (saved && limits.metadataHigh) || limits.topicHigh;
      const assessment = { status:best>=high?'semantically-related':best<low?'suspected-mismatch':'uncertain',
        retrieval: task.retrieval || undefined, method:'embedding-screening',inferencePerformed:true,evidence, queryInput:result.inferenceProvenance[task.queryIndex] || null,
        reason:best>=high?'The bounded evidence is topically related; identity and factual correctness remain unconfirmed.':best<low?'The query is weakly related to the bounded evidence. Inspect the text; later sections, generic headings or alternate wording may supply missing context.':'Similarity falls in this model’s provisional review range.' };
      if(task.field==='title'){result.title=assessment;result.ranked=evidence;}
      else if(task.field==='title-support')result.titleAI=assessment;
      else if(task.field==='subject')result.subject=assessment;
      else if(task.field==='keyword')result.keywordItems.push({...assessment,keyword:task.keyword});
      else if(task.field==='figure')result.figureItems.push({...assessment,figureId:task.figureId,reason:assessment.status==='suspected-mismatch'?'The description has little in common with the figure’s caption; it may describe a different image.':assessment.reason});
      else if(task.field==='contents')result.contentItems.push({...assessment,contentsId:task.contentsId,reason:assessment.status==='semantically-related'?'A heading on the expected page is closely related; the contents entry is probably worded differently.':assessment.status==='suspected-mismatch'?'No heading on the expected page is related to this contents entry.':assessment.reason});
      else if(task.field==='name')result.nameItems.push({...assessment,nameId:task.nameId,reason:assessment.status==='semantically-related'?'The two titles are closely related in meaning; they likely name the same document.':assessment.status==='suspected-mismatch'?'The two titles have little in common in meaning; one may name a different document.':assessment.reason});
      else result.sectionItems.push({...assessment,heading:task.heading,queryIndex:task.queryIndex,bodyIndex:task.evidence[0].embeddingIndex,position:task.position});
    }
    // A low score alone mostly catches short, general headings ("Ways forward"). Keep a mismatch only when a nearby
    // section's text fits the heading clearly better than its own: a heading that seems to belong somewhere else.
    result.sectionItems = result.sectionItems.map((item, index, all) => {
      const { queryIndex, bodyIndex, position, ...rest } = item;
      const unplaced = { ...rest, status: 'uncertain', reason: 'The heading scores low against its own text, as short or general headings often do; no nearby section fits it better.' };
      if (limits.sectionGain) {
        const place = betterPlace(all, index, (a, b) => cosine(vectors[a.queryIndex], vectors[b.bodyIndex]));
        if (place?.gain >= limits.sectionGain) return { ...rest, status: 'suspected-mismatch',
          betterMatch: { heading: place.heading.text, page: place.heading.page || null, similarity: place.similarity, gain: place.gain },
          reason: `The text under “${place.heading.text}” seems to fit this heading better than its own text does. The heading or the text may be in the wrong place.` };
        return item.status === 'suspected-mismatch' ? unplaced : rest;
      }
      if (item.status !== 'suspected-mismatch') return rest;
      const own = cosine(vectors[queryIndex], vectors[bodyIndex]);
      const better = all.map((other, j) => ({ other, j })).filter(({ j }) => j !== index && Math.abs(j - index) <= 5)
        .map(({ other }) => ({ heading: other.heading, similarity: cosine(vectors[queryIndex], vectors[other.bodyIndex]) }))
        .sort((x, y) => y.similarity - x.similarity)[0];
      if (better && better.similarity >= own + limits.sectionMargin && better.similarity >= limits.topicLow)
        return { ...rest, betterMatch: { heading: better.heading?.text || null, page: better.heading?.page || null, similarity: better.similarity },
          reason: `This heading relates more closely to the text under “${better.heading?.text || 'a nearby heading'}” than to its own section. It may be misplaced or mislabelled.` };
      return unplaced;
    });
  }
  const aggregate = (items, reason, incomplete=false) => ({ status:items.some(i=>i.status==='suspected-mismatch')?'suspected-mismatch':items.length&&!incomplete&&items.every(i=>i.status==='semantically-related')?'semantically-related':'uncertain',
    reason,method:'embedding-screening',inferencePerformed:items.length>0,evidence:items.flatMap(i=>i.evidence).slice(0,6) });
  if(requested('keywords')) {
    result.keywordCoverage.evaluatedTerms=result.keywordItems.length;
    result.keywordCoverage.skippedTerms=keywordTerms.length-result.keywordItems.length;
    result.keywords=aggregate(result.keywordItems,`${result.keywordItems.length} of ${keywordTerms.length} keyword terms/phrases screened individually against ${input.documentEvidence ? 'selected document excerpts' : 'opening text'}. Terms are screened separately; related terms do not average away flagged terms. Unscreened terms remain unassessed.`,result.keywordCoverage.skippedTerms>0);
  }
  if(requested('sections')) {
    result.sectionCoverage.evaluatedPairs = result.sectionItems.length; result.sectionCoverage.skippedPairs = availableSections.length - result.sectionItems.length;
    result.sections=aggregate(result.sectionItems,`${result.sectionItems.length} of ${availableSections.length} supplied tagged heading/body pairs screened for topical relatedness. This does not validate assigned roles, reading order or factual claims.`,result.sectionCoverage.skippedPairs>0);
  }
  result.figureCoverage.evaluated = result.figureItems.length;
  result.figureCoverage.skipped = result.figureCoverage.candidates - result.figureItems.length;
  result.contentCoverage.evaluated = result.contentItems.length;
  result.contentCoverage.skipped = result.contentCoverage.candidates - result.contentItems.length;
  for (const field of allowed) {
    if (!Object.hasOwn(result[field],'inferencePerformed')) result[field].inferencePerformed=false;
    if (!result[field].method) result[field].method='insufficient-evidence';
  }
  return {...result,assessment:result.title};
}
