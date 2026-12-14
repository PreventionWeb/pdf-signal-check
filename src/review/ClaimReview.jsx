import React, { useEffect, useRef, useState } from 'react';
import { Textarea } from '@undrr/undrr-mangrove/components/Textarea.js';
import { Button, Checkbox, Select } from '../ui/react.jsx';
import { claimQuestion } from '../export/claim-question.js';
import { downloadBlob } from '../export/download.js';
import { safeFilename } from '../export/snapshot.js';
import { claimToken, normalizeTerm, pairId, relatedStatements } from './claim-evidence.js';
import { editorSearch } from './editor-search.js';
import { summaryId } from './summary-evidence.js';
import { actions, orderedDecisions } from '../export/designer-handoff.js';
import { ClaimDecisions } from './ClaimDecisions.jsx';
import { PairDecision } from './PairDecision.jsx';
import { ShowOnPage } from './places.jsx';

function Passage({ target, terms = [], onInspect, number, compare = false, children }) {
  const pieces = (target.displayText || target.text).split(claimToken);
  return <section className="heading-review-pair">
    {children || <strong>Page {target.page}</strong>}
    {target.guidance && <p><strong>{target.guidance.title}.</strong> {target.guidance.detail}</p>}
    {target.contrast && <p><strong>Check the wording.</strong> {target.contrast[0] === target.contrast[1]
      ? `Both passages say “${target.contrast[0]}”, but the groups may be in reverse order. Check which group the figure describes.`
      : `Your claim says “${target.contrast[0]}”. This passage says “${target.contrast[1]}”. Compare the groups, their order and any limits on the claim.`}</p>}
    {target.context && <p className="model-note">{target.context}</p>}
    <p className="heading-review-excerpt">{pieces.map((piece, i) =>
      (compare ? /^\d/.test(piece) : terms.includes(normalizeTerm(piece))) ? <mark key={i}>{piece}</mark> : piece)}</p>
    <ShowOnPage excerpt={number} target={target} onInspect={onInspect} />
  </section>;
}

export function ClaimReview({ report, file, onInspect, onClear, titleRef, narrow, decisions = [], setDecisions, choices = [], guide, initialComparison = null, initialPair = null }) {
  const [pair, setPair] = useState(initialPair);
  const [input, setInput] = useState(initialComparison?.query || '');
  const [related, setRelated] = useState(true);
  const [source, setSource] = useState(initialComparison?.source || null);
  const [result, setResult] = useState(initialComparison);
  const [selected, setSelected] = useState([]);
  const [notes, setNotes] = useState({});
  const [action, setAction] = useState('hold');
  const question = notes[action] || '';
  const [target, setTarget] = useState(initialComparison?.query || '');
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState('');
  const status = useRef(null);
  const form = useRef(null);
  const decision = useRef(null);
  // Returning from a zoomed comparison resizes every preceding page.
  // Align the desktop viewer with the new suggestion after the save.
  const preview = guide && !result && !pair && !narrow
    ? guide.next || guide.rows.find(row => row.decision?.action === 'hold')?.source || guide.rows[0]?.source
    : null;
  useEffect(() => {
    if (preview) onInspect(preview);
  }, [preview]);
  useEffect(() => {
    if (initialComparison && !narrow) onInspect(initialComparison.matches[0]);
  }, []);
  const showDecision = () => {
    const heading = decision.current;
    const pane = heading.closest('.page-pins-detail-pane');
    heading.focus({ preventScroll: true });
    if (pane && pane.scrollHeight > pane.clientHeight) {
      pane.scrollTop += heading.getBoundingClientRect().top - pane.getBoundingClientRect().top - 12;
    } else heading.scrollIntoView({ block: 'start' });
  };
  const pairs = relatedStatements(report);
  const [error, setError] = useState('');
  const hasDraft = selected.length > 0 || Object.values(notes).some(value => value.trim()) || action !== 'hold' || (result && target !== result.query);
  const identity = result && (result.source ? summaryId(result.source) : JSON.stringify(['draft', target.trim()]));
  const duplicate = decisions.find(item => item.id === identity && item !== editing);
  const reset = message => {
    setEditing(null);
    setResult(null);
    setInput('');
    setSource(null);
    setRelated(true);
    setSelected([]);
    setNotes({});
    setTarget('');
    setAction('hold');
    setError('');
    returnToHandoff(message);
  };
  const openPair = value => {
    setPair(value);
    onClear();
    requestAnimationFrame(() => titleRef.current?.focus());
  };
  const revealComparison = () => requestAnimationFrame(() => {
    const pane = status.current?.closest('.page-pins-detail-pane');
    if (guide && pane && window.matchMedia('(min-width: 1200px)').matches) {
      pane.scrollTop = 0;
      titleRef.current?.focus({ preventScroll: true });
    } else if (guide && window.matchMedia('(max-width: 820px)').matches) {
      titleRef.current?.scrollIntoView({ block: 'start' });
    } else status.current?.scrollIntoView({ block: 'start' });
  });
  const edit = item => {
    if (item.result.pair) return openPair(item.result.pair);
    setEditing(item);
    setResult(item.result);
    setSource(item.result.source || null);
    setInput(item.result.query);
    setRelated(!!item.result.related);
    setSelected(item.selected);
    setNotes({ [item.action]: item.note });
    setTarget(item.target);
    setAction(item.action);
    setError('');
    setNotice('');
    onClear();
    revealComparison();
  };
  const returnToHandoff = message => {
    setPair(null);
    setNotice(message);
    onClear();
    requestAnimationFrame(() => (guide ? titleRef.current : document.getElementById('decisions-heading'))?.focus());
  };
  const record = (item, editing) => {
    setDecisions(orderedDecisions(editing ? decisions.map(existing => existing === editing ? item : existing) : [...decisions, item]));
    const finish = item.result.pair ? returnToHandoff : reset;
    finish(editing ? 'Decision updated.' : guide ? 'Decision added.' : 'Decision added. Check another claim below or download the handoff.');
  };
  const changed = result && (!!result.related !== (!!source || related) || input.trim() !== result.query.trim() || source !== (result.source || null));
  const save = (query, passages, note, original) => {
    const text = claimQuestion(file, query, passages, note, original);
    downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), safeFilename(file.name) + '-author-question.txt');
  };
  const compare = (text, original, textarea) => {
    const next = editorSearch(report, text, original, !!original || related);
    if (next.error) { setError(next.error); return; }
    setError('');
    setSelected([]);
    setNotes({});
    onClear();
    setNotice('');
    setAction('hold');
    setTarget(next.query);
    setResult(next);
    if (narrow) textarea?.blur();
    revealComparison();
    if (!narrow && next.matches?.length) onInspect(next.matches[0]);
  };
  const start = item => {
    setInput(item.text);
    setSource(item);
    compare(item.text, item);
  };
  const excerpts = result?.matches.filter(p => !p.widerContext) || [];
  const wider = result?.matches.filter(p => p.widerContext) || [];
  const renderExcerpt = (target, index) => <div key={target.passageIndex}>
    <Passage compare={result.related} number={index + 1} target={target} terms={result.terms} onInspect={onInspect}>
      <Checkbox className="claim-include" label={`Include excerpt ${index + 1} from page ${target.page}`}
      checked={selected.includes(target)} disabled={selected.length === 2 && !selected.includes(target)}
      onChange={event => setSelected(event.target.checked ? [...selected, target] : selected.filter(t => t !== target))} />
      {selected.at(-1) === target && (excerpts.length > 2 || result.source) &&
        <Button onClick={showDecision}>Go to decision ({selected.length} selected)</Button>}
    </Passage>
  </div>;
  if (pair) {
    const existing = decisions.find(item => item.id === pairId(pair));
    return <article className="claim-review">
      <h2 className="review-detail-title" tabIndex={-1} ref={titleRef}>{existing ? 'Edit designer decision' : 'Decision for the designer'}</h2>
      <PairDecision pair={pair} existing={existing} onSave={item => record(item, existing)}
        onCancel={() => returnToHandoff('Decision cancelled.')}
        renderPassage={(p, number) => <Passage key={number} target={p} number={number} compare onInspect={onInspect}>
          <strong>Excerpt {number} · Page {p.page}</strong>
        </Passage>} />
    </article>;
  }
  return <article className="claim-review">
    <h2 className="review-detail-title" tabIndex={-1} ref={titleRef}>{guide ? 'Review summary claims' : 'Check a claim'}</h2>
    {guide && !result && <>
      <p>These suggestions cover selected statements only. Check the rest of the summary and any footnotes on the original pages.</p>
      <p><strong>{guide.done} of {guide.rows.length} decisions recorded</strong> · {guide.held} held for the author</p>
      {guide.next && <section className="heading-review-pair">
        <strong>Page {guide.next.page}</strong>
        <p>{guide.next.displayText || guide.next.text}</p>
        <p>{guide.next.prompt}</p>
        <Button variant="primary" onClick={() => start(guide.next)}>Compare with other pages</Button>
      </section>}
      {guide.rows.length > guide.done + 1 && <details>
        <summary>Choose another claim</summary>
        {guide.rows.filter(row => !row.decision && row.source !== guide.next).map(({ source }) =>
          <button type="button" className="claim-source" key={summaryId(source)} onClick={() => start(source)}>
            Page {source.page} · {source.displayText || source.text}
          </button>)}
      </details>}
      {error && <p role="alert">{error} Use Check a claim to search for fewer words.</p>}
    </>}
    {guide && result && !editing && <Button onClick={() => reset('')}>{hasDraft ? 'Discard draft and return to summary claims' : 'Back to summary claims'}</Button>}
    {!guide && <p>Compare a draft sentence with the PDF. Check the original page for footnotes and column order.</p>}
    {(!guide || (!result && decisions.length > 0)) && <ClaimDecisions file={file} hash={report.file?.sha256} items={decisions} editing={editing} notice={notice}
      onEdit={edit} onRemove={item => { setDecisions(decisions.filter(d => d !== item)); setNotice('Decision removed.'); }} />}
    {!guide && !editing && pairs.length > 0 && <details>
      <summary>Related passages found by AI ({pairs.length})</summary>
      <p>These experimental suggestions come from the earlier PDF check. They’re separate from your search. Could different dates, groups or units explain the figures?</p>
      {pairs.map(({ a, b, values = [] }, index) => <section key={index} className="heading-review-list">
        <h3>Pages {a.page} and {b.page}</h3>
        <Passage target={a} terms={values.map(v => String(v.a))} onInspect={onInspect} />
        <Passage target={b} terms={values.map(v => String(v.b))} onInspect={onInspect} />
        <Button onClick={() => openPair(pairs[index])}>
          {decisions.some(item => item.id === pairId(pairs[index]))
            ? 'Edit designer decision' : 'Record a decision for the designer'}
        </Button>
        <Button onClick={() => save('', [a, b])}>Save this pair for the author (.txt)</Button>
      </section>)}
    </details>}
    {!guide && !editing && choices.length > 0 && <details>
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
    {!guide && !editing && <form ref={form} onSubmit={event => {
      event.preventDefault();
      if (result && !changed) return;
      compare(input, source, event.currentTarget.querySelector('textarea'));
    }}>
      <Textarea id="claim-query" label={source ? `Summary on page ${source.page} · edit to search all pages` : 'Sentence, keywords or number'} rows={3}
        value={input} spellCheck={false} autoComplete="off"
        onChange={event => { setSource(null); setInput(event.target.value); setError(''); }}
        placeholder="For example, households reached" />
      {!source && <Checkbox className="claim-include" label="Include related wording (English)" checked={related}
        onChange={event => { setRelated(event.target.checked); setError(''); }} />}
      {(source || related) && <p className="model-note">Combines word and number matches with related wording. Check dates, groups and units on the page.</p>}
      {changed && hasDraft && <p>A new search clears your note and selections. Save any changes you want to keep.</p>}
      <Button type="submit" variant="primary" disabled={!input.trim() || !!result && !changed}>
        {changed && hasDraft ? 'Clear draft and find passages' : source ? 'Compare with other pages' : 'Find passages'}
      </Button>
      {error && <p role="alert">{error}</p>}
    </form>}
    {changed && <p>Still showing results for “{result.query}”. Run the search again to see new matches.</p>}
    <p ref={status} role="status">{result && (result.count
      ? `Showing ${excerpts.length} possible ${excerpts.length === 1 ? 'match' : 'matches'}${result.source ? ' on other pages' : ''}. A match doesn’t confirm the claim.`
      : 'No matching text found. Try fewer words or another spelling. Text inside images may be missing.')}</p>
    {editing && <><p>Editing a decision for “{result.query}”</p><Button onClick={() => reset('Edit cancelled.')}>Cancel edit</Button></>}
    {result && <>
      {result.source && <><strong>Summary to verify</strong><p>{result.source.prompt}</p><Passage target={result.source} onInspect={onInspect} compare /></>}
      {result.matches.length > 0 && <p>{result.source ? 'The handoff includes the summary claim.' : 'Do the dates, groups and units agree?'} Choose up to two supporting excerpts with their nearby text.</p>}
      <div className="heading-review-list">
        {excerpts.map(renderExcerpt)}
        {wider.length > 0 && <details key={result.query} open={editing && wider.some(p => editing.selected.includes(p)) || undefined}>
          <summary>Show wider context ({wider.length})</summary>
          {wider.map((passage, index) => renderExcerpt(passage, excerpts.length + index))}
        </details>}
      </div>
      <h3 ref={decision} tabIndex={-1}>Decision for the designer</h3>
      {!result.source && <Textarea id="claim-target" label="Draft line or location" rows={2} value={target}
        onChange={event => setTarget(event.target.value)} spellCheck={false} placeholder="Identify the line the designer should review" />}
      {!selected.length ? <p className="model-note">No supporting excerpts selected.</p> :
        <details>
          <summary>Selected evidence · {selected.map(p => `Excerpt ${result.matches.indexOf(p) + 1} on page ${p.page}`).join(', ')}</summary>
          {selected.map(p => <Passage key={p.passageIndex} target={p} compare onInspect={onInspect} />)}
        </details>}
      <Select id="claim-action" label="What should the designer do?" value={action}
        options={actions} onChange={event => setAction(event.target.value)} />
      {action === 'hold' && <p className="model-note">Ask which figure or wording the source supports. The designer will wait for confirmation.</p>}
      {action === 'replace' && <p className="model-note">Enter the exact approved text the designer should use.</p>}
      <Textarea value={question} onChange={event => setNotes({ ...notes, [action]: event.target.value })} id="author-note"
        label={action === 'replace' ? 'Approved replacement wording' : action === 'keep' ? 'Note for the designer (optional)' : 'Question for the author'}
        rows={3} spellCheck={false} />
      {duplicate && <p role="alert">This claim is already in your handoff. Edit that decision above.</p>}
      <Button variant="primary" disabled={!!duplicate || !target.trim() || (action !== 'keep' && !question.trim())}
        onClick={() => record({ id: identity, action, result, target, note: question, selected }, editing)}>{editing ? 'Update decision' : 'Add to designer handoff'}</Button>
      {editing && <Button onClick={() => reset('Edit cancelled.')}>Cancel edit</Button>}
      {!editing && action === 'hold' && selected.length > 0 &&
        <Button onClick={() => save(target.trim() || result.query, selected, question, result.source)}>Save question for author (.txt)</Button>}
    </>}
    <p className="model-note">Search stays on this device. These comparisons don’t change the score or fix list.</p>
  </article>;
}
