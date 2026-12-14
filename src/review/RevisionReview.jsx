import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Textarea } from '@undrr/undrr-mangrove/components/Textarea.js';
import { Button, Select } from '../ui/react.jsx';
import { downloadBlob } from '../export/download.js';
import { safeFilename } from '../export/snapshot.js';
import { readRevision, revisionLimit, revisionNotes, revisionSummary, verdicts } from '../export/revision.js';
import { compareDecision, revisionPreview } from './revision-evidence.js';
import { ShowOnPage } from './places.jsx';

function Wording({ title, text, evidence, onInspect }) {
  const { matches, possible } = evidence;
  return <section className="heading-review-pair">
    <strong>{title}</strong>
    <p>{text}</p>
    {matches.length ? <>
      <p>Wording found on {matches.length === 1 ? 'one page' : matches.length + ' pages'}.</p>
      {matches.map(p => <ShowOnPage key={p.page} target={p} onInspect={onInspect} />)}
    </> : <>
      <p>Exact wording not found. It may have changed, moved into an image or been removed.</p>
      {possible.map(p => <div key={p.passageIndex}>
        <p>Possible match on page {p.page} — {p.displayText || p.text}</p>
        <ShowOnPage target={p} onInspect={onInspect} />
      </div>)}
    </>}
  </section>;
}

export function RevisionReview({ report, file, titleRef, revision, setRevision, onInspect, onClear }) {
  const [error, setError] = useState('');
  const attempt = useRef(0);
  const current = revision?.plan.decisions[revision.index];
  const comparison = useMemo(() => current && compareDecision(report, current), [report, current]);
  useEffect(() => () => { attempt.current++; }, []);
  useEffect(() => {
    if (!current || !window.matchMedia('(min-width: 1200px)').matches) return;
    const target = revisionPreview(current, comparison);
    if (target) onInspect(target);
  }, [current, comparison]);
  const load = async selected => {
    if (!selected) return;
    const token = ++attempt.current;
    setError('');
    if (selected.size > revisionLimit) return setError('Choose a revision file no larger than 5 MB.');
    try {
      const plan = readRevision(await selected.text());
      if (token !== attempt.current) return;
      setRevision({ plan, index: 0, reviews: [] });
    } catch {
      if (token === attempt.current) setError('Choose the revision file (.json) saved with the earlier handoff. A PDF, text handoff or analysis report won’t work.');
    }
  };
  const heading = <h2 className="review-detail-title" tabIndex={-1} ref={titleRef}>Check a revision</h2>;
  if (!revision) return <article className="claim-review">
    {heading}
    <p>Open the revised PDF first, then choose the revision file you saved from the earlier PDF.</p>
    <p>Current PDF — {file.name}</p>
    <label htmlFor="revision-file" className="mg-button mg-button-primary upload-button">Choose revision file (.json)</label>
    <input id="revision-file" className="mg-u-sr-only" type="file" accept=".json,application/json"
      onChange={event => { load(event.target.files[0]); event.target.value = ''; }} />
    {error && <p role="alert">{error}</p>}
    <p className="model-note">Need a revision file? In the earlier PDF, open Check a claim, add your decisions and save the revision file under Designer handoff. Everything stays on this device.</p>
  </article>;
  const { plan, index, reviews } = revision;
  const item = plan.decisions[index];
  const review = reviews[index] || { verdict: verdicts[0], note: '' };
  const change = patch => {
    const next = [...reviews];
    next[index] = { ...review, ...patch, locations: comparison.locations };
    setRevision({ ...revision, reviews: next });
  };
  const move = next => {
    setRevision({ ...revision, index: next });
    onClear();
    requestAnimationFrame(() => {
      titleRef.current?.focus({ preventScroll: true });
      const pane = titleRef.current?.closest('.page-pins-detail-pane');
      if (pane) {
        pane.scrollTop = 0;
        if (!window.matchMedia('(min-width: 1200px)').matches) pane.scrollIntoView({ block: 'start' });
      }
    });
  };
  const summary = revisionSummary(revision);
  return <article className="claim-review">
    {heading}
    <p>Earlier PDF — {plan.original}<br />Current PDF — {file.name}</p>
    {plan.sha256 && report.file?.sha256 === plan.sha256
      ? <p role="alert">This is the same PDF as the original. Open the revised copy to check changes.</p>
      : <p>Confirm this is the right proof. Matching wording elsewhere doesn’t prove the requested change was made.</p>}
    <p role="status"><strong>{summary}</strong></p>
    <Select id="revision-item" label="Decision to check" value={String(index)}
      options={plan.decisions.map((d, i) => ({ value: String(i), label: (i + 1) + '. ' + (reviews[i]?.verdict || verdicts[0]) + ' · ' + d.originals[0].text.slice(0, 40) }))}
      onChange={e => move(Number(e.target.value))} />
    {item.action === 'hold' && <p><strong>Hold for the author</strong> — {item.note}</p>}
    {item.action === 'keep' && <p><strong>Keep as written</strong> {item.note}</p>}
    {item.originals.map((p, i) => <React.Fragment key={i}>
      <Wording title={p.page ? 'Earlier PDF, page ' + p.page : 'Draft line or location'} text={p.text} evidence={comparison.originals[i]} onInspect={onInspect} />
      {item.replaceIndex === i && <Wording title="Approved replacement for this passage" text={item.note} evidence={comparison.replacement} onInspect={onInspect} />}
    </React.Fragment>)}
    {comparison.alreadyPresent && <p>The approved wording was already in the earlier evidence. Check the location of the requested change.</p>}
    {!!item.references.length && <details><summary>Evidence from the earlier PDF</summary>
      {item.references.map((p, i) => <p key={i}>Page {p.page} · {p.text}</p>)}
    </details>}
    <Select id="revision-verdict" label="Your verdict" value={review.verdict}
      options={verdicts.map(value => ({ value, label: value }))} onChange={e => change({ verdict: e.target.value })} />
    {(comparison.originals.some(e => e.possible.length) || !!comparison.replacement?.possible.length) && <p className="model-note">
      Possible matches are for review only. To include revised wording in the download, quote it with its page number in your note.
    </p>}
    <Textarea id="revision-note" spellCheck={false} autoComplete="off" label="Revision note (optional)" rows={2} value={review.note}
      onChange={e => change({ note: e.target.value })} />
    <Button disabled={!index} onClick={() => move(index - 1)}>Previous decision</Button>
    <Button disabled={index === plan.decisions.length - 1} onClick={() => move(index + 1)}>Next decision</Button>
    <p><strong>{summary}</strong></p>
    <p className="model-note">Download before opening another PDF or reloading. The review includes decisions you haven’t checked yet.</p>
    <Button variant="primary" onClick={() => downloadBlob(new Blob([revisionNotes(file, revision, report.file?.sha256)], { type: 'text/plain;charset=utf-8' }), safeFilename(file.name) + '-revision-review.txt')}>Download revision review (.txt)</Button>
    <details><summary>Change revision file</summary>
      <Button onClick={() => { onClear(); setRevision(null); }}>Clear review and choose another file</Button>
    </details>
  </article>;
}
