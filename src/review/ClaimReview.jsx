import React, { useMemo, useRef, useState } from 'react';
import { Textarea } from '@undrr/undrr-mangrove/components/Textarea.js';
import { Button, Checkbox } from '../ui/react.jsx';
import { claimQuestion } from '../export/claim-question.js';
import { downloadBlob } from '../export/download.js';
import { safeFilename } from '../export/snapshot.js';
import { claimToken, normalizeTerm, findClaimEvidence, relatedStatements } from './claim-evidence.js';
import { summaryChoices, findRelatedPassages } from './summary-evidence.js';
import { ShowOnPage } from './places.jsx';

function Passage({ target, terms = [], onInspect, number, compare = false, children }) {
  const pieces = (target.displayText || target.text).split(claimToken);
  return <section className="heading-review-pair">
    {children || <strong>Page {target.page}</strong>}
    {target.context && <p className="model-note">{target.context}</p>}
    <p className="heading-review-excerpt">{pieces.map((piece, i) =>
      (compare ? /^\d/.test(piece) : terms.includes(normalizeTerm(piece))) ? <mark key={i}>{piece}</mark> : piece)}</p>
    <ShowOnPage excerpt={number} target={target} onInspect={onInspect} />
  </section>;
}

export function ClaimReview({ report, file, onInspect, onClear, titleRef, narrow }) {
  const [input, setInput] = useState('');
  const choices = useMemo(() => summaryChoices(report), [report]);
  const [related, setRelated] = useState(false);
  const [source, setSource] = useState(null);
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState([]);
  const [question, setQuestion] = useState('');
  const status = useRef(null);
  const form = useRef(null);
  const pairs = relatedStatements(report);
  const [error, setError] = useState('');
  const hasDraft = selected.length > 0 || !!question.trim();
  const changed = result && (!!result.related !== (!!source || related) || input.trim() !== result.query.trim() || source !== (result.source || null));
  const save = (query, passages, note, original) => {
    const text = claimQuestion(file, query, passages, note, original);
    downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), safeFilename(file.name) + '-author-question.txt');
  };
  return <article className="claim-review">
    <h2 className="review-detail-title" tabIndex={-1} ref={titleRef}>Check a claim</h2>
    <p>Compare a draft sentence with the PDF. Check the original page for footnotes and column order.</p>
    {choices.length > 0 && <details>
      <summary>Compare a statement from this PDF’s summary</summary>
      <p>Choose a short passage to look for related wording on other pages. Up to 12 passages from labelled summaries are shown.</p>
      {choices.map((item, index) => <button key={index} type="button" className="claim-source"
        onClick={event => {
          setSource(item);
          setInput(item.text);
          setError('');
          event.currentTarget.closest('details').open = false;
          requestAnimationFrame(() => form.current?.querySelector('button[type=submit]')?.focus());
        }}>Page {item.page} · {item.displayText || item.text}</button>)}
    </details>}
    <form ref={form} onSubmit={event => {
      event.preventDefault();
      if (result && !changed) return;
      const next = source || related ? findRelatedPassages(report, input, source) : findClaimEvidence(report, input);
      if (next.error) { setError(next.error); return; }
      setError('');
      setSelected([]);
      setQuestion('');
      onClear();
      setResult(next);
      if (narrow) {
        event.currentTarget.querySelector('textarea')?.blur();
        requestAnimationFrame(() => status.current?.scrollIntoView({ block: 'start' }));
      }
      if (!narrow && next.matches?.length) onInspect(next.matches[0]);
    }}>
      <Textarea id="claim-query" label={source ? `Summary on page ${source.page} · edit to search all pages` : 'Sentence, keywords or number'} rows={3}
        value={input} spellCheck={false} autoComplete="off"
        onChange={event => { setSource(null); setInput(event.target.value); setError(''); }}
        placeholder="For example, households reached" />
      {!source && <Checkbox className="claim-include" label="Look for related wording (English)" checked={related}
        onChange={event => { setRelated(event.target.checked); setError(''); }} />}
      {(source || related) && <p className="model-note">Looks for similar words and gives more weight to matching dates and places. Check the meaning yourself.</p>}
      {changed && hasDraft && <p>A new search clears your note and selections. Save any changes you want to keep.</p>}
      <Button type="submit" variant="primary" disabled={!input.trim() || !!result && !changed}>
        {changed && hasDraft ? 'Clear draft and find passages' : source ? 'Compare with other pages' : 'Find passages'}
      </Button>
      {error && <p role="alert">{error}</p>}
    </form>
    {changed && <p>Still showing results for “{result.query}”. Any download uses this wording.</p>}
    <p ref={status} role="status">{result && (result.count
      ? result.related ? `Showing ${result.matches.length} of ${result.count} possible matches${result.source ? ' on other pages' : ''}. Check dates, groups and highlighted numbers. The first match may be about something else.`
        : `Showing ${result.matches.length} of ${result.count} passages with matching words or numbers. A match doesn’t confirm the claim.`
      : result.related ? 'No close match found. Try ordinary keyword search or check the page images.' : 'No matching text found. Try fewer words or another spelling. Text inside images may be missing.')}</p>
    {result?.matches?.length > 0 && <>
      {result.source && <><strong>Summary to verify</strong><Passage target={result.source} onInspect={onInspect} compare /></>}
      <p>{result.source ? 'The summary is included automatically.' : 'Do the dates, groups and units agree?'} Select one or two excerpts, then add your question below the list.</p>
      <div className="heading-review-list">{result.matches.map((target, index) => <div key={target.passageIndex}>
        <Passage compare={result.related} number={index + 1} target={target} terms={result.terms} onInspect={onInspect}>
          <Checkbox className="claim-include" label={`Include excerpt ${index + 1} from page ${target.page}`}
          checked={selected.includes(target)} disabled={selected.length === 2 && !selected.includes(target)}
          onChange={event => setSelected(event.target.checked ? [...selected, target] : selected.filter(t => t !== target))} />
        </Passage>
      </div>)}</div>
      <Textarea value={question} onChange={event => setQuestion(event.target.value)} id="author-note" label="Question for the author (optional)" rows={2} spellCheck={false}
          placeholder="What should the author confirm?" />
      <Button disabled={!selected.length} onClick={() => save(result.query, selected, question, result.source)}>
        Save question for author (.txt)
      </Button>
    </>}
    {pairs.length > 0 && <details>
      <summary>Related passages found by AI ({pairs.length})</summary>
      <p>These experimental suggestions come from the earlier PDF check. They’re separate from your search. Could different dates, groups or units explain the figures?</p>
      {pairs.map(({ a, b, values = [] }, index) => <section key={index} className="heading-review-list">
        <h3>Pages {a.page} and {b.page}</h3>
        <Passage target={a} terms={values.map(v => String(v.a))} onInspect={onInspect} />
        <Passage target={b} terms={values.map(v => String(v.b))} onInspect={onInspect} />
        <Button onClick={() => save('', [a, b])}>Save this pair for the author (.txt)</Button>
      </section>)}
    </details>}
    <p className="model-note">Search stays on this device. These comparisons don’t change the score or fix list.</p>
  </article>;
}
