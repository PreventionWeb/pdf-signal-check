import React, { useRef, useState } from 'react';
import { Textarea } from '@undrr/undrr-mangrove/components/Textarea.js';
import { Button, Checkbox } from '../ui/react.jsx';
import { claimQuestion } from '../export/claim-question.js';
import { downloadBlob } from '../export/download.js';
import { safeFilename } from '../export/snapshot.js';
import { claimToken, normalizeTerm, findClaimEvidence, relatedStatements } from './claim-evidence.js';
import { ShowOnPage } from './places.jsx';

function Passage({ target, terms = [], onInspect, number }) {
  const pieces = (target.displayText || target.text).split(claimToken);
  return <section className="heading-review-pair">
    <strong>{number && `Excerpt ${number} · `}Page {target.page}</strong>
    {target.context && <p className="model-note">{target.context}</p>}
    <p className="heading-review-excerpt">{pieces.map((piece, i) =>
      terms.includes(normalizeTerm(piece)) ? <mark key={i}>{piece}</mark> : piece)}</p>
    <ShowOnPage excerpt={number} target={target} onInspect={onInspect} />
  </section>;
}

export function ClaimReview({ report, file, onInspect, onClear, titleRef, narrow }) {
  const [input, setInput] = useState('');
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState([]);
  const [question, setQuestion] = useState('');
  const status = useRef(null);
  const pairs = relatedStatements(report);
  const [error, setError] = useState('');
  const hasDraft = selected.length > 0 || !!question.trim();
  const changed = result && input.trim() !== result.query;
  const save = (query, passages) => {
    const text = claimQuestion(file, query, passages, query && question);
    downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), safeFilename(file.name) + '-author-question.txt');
  };
  return <article className="claim-review">
    <h2 className="review-detail-title" tabIndex={-1} ref={titleRef}>Check a claim</h2>
    <p>Find passages to compare with a draft sentence. Check the original page for footnotes and column order.</p>
    <form onSubmit={event => {
      event.preventDefault();
      if (result && !changed) return;
      const next = findClaimEvidence(report, input);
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
      <Textarea id="claim-query" label="Sentence, keywords or number" rows={3}
        value={input} spellCheck={false} autoComplete="off"
        onChange={event => { setInput(event.target.value); setError(''); }}
        placeholder="For example, households reached" />
      {changed && hasDraft && <p>Save your current question first. A new search clears your note and selections.</p>}
      <Button type="submit" variant="primary" disabled={!input.trim() || !!result && !changed}>
        {changed && hasDraft ? 'Clear draft and find passages' : 'Find passages'}
      </Button>
      {error && <p role="alert">{error}</p>}
    </form>
    {changed && <p>Still showing results for “{result.query}”. Any download uses this wording.</p>}
    <p ref={status} role="status">{result && (result.count
      ? `Showing ${result.matches.length} of ${result.count} passages with matching words or numbers. A match doesn’t confirm the claim.`
      : 'No matching text found. Try fewer words or another spelling. Text inside images may be missing.')}</p>
    {result?.matches?.length > 0 && <>
      <p>Do the dates, groups and units agree? Select up to two excerpts to save with your question.</p>
      <Textarea value={question} onChange={event => setQuestion(event.target.value)} id="author-note" label="Question for the author (optional)" rows={2} spellCheck={false}
          placeholder="Where is the draft wording? What should the author confirm?" />
      <div className="heading-review-list">{result.matches.map((target, index) => <div key={target.passageIndex}>
        <Passage number={index + 1} target={target} terms={result.terms} onInspect={onInspect} />
        <Checkbox className="claim-include" label={`Include excerpt ${index + 1} from page ${target.page}`}
          checked={selected.includes(target)} disabled={selected.length === 2 && !selected.includes(target)}
          onChange={event => setSelected(event.target.checked ? [...selected, target] : selected.filter(t => t !== target))} />
      </div>)}</div>
      {selected.length > 0 && <div className="claim-save">
        <Button onClick={() => save(result.query, selected)}>Save question for author (.txt)</Button>
      </div>}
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
