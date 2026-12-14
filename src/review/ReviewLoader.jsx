import React, { useEffect, useState } from 'react';
import { Button, Loader, Notice } from '../ui/react.jsx';
import { downloadJson } from '../export/download.js';

function LimitNotice({ state, controller, onReturnBatch }) {
  const { file, limitReached: limit } = state.report;
  const tooLong = limit.kind === 'pages';
  const pages = file.pages.toLocaleString('en-US');
  return <section className="analysis-limit">
    <h1 className="flow-title" id="flow-title" tabIndex={-1}>{tooLong ? 'Check this PDF in sections' : 'This PDF is too complex to check in one pass'}</h1>
    <p><strong>{state.file.name}</strong> · {pages} pages</p>
    <p>{tooLong
      ? `The limit is ${limit.maximum.toLocaleString('en-US')} pages per file. No pages were checked.`
      : `The check stopped after ${limit.inspected.toLocaleString('en-US')} of ${pages} pages because the document reached a processing limit.`}</p>
    <p>Keep the original PDF. Export chapters as separate PDFs from the source document, preserving tags and page numbers where possible. Choose the smaller files together to check them in a batch.</p>
    <p>A chapter check covers only that file. Review links, totals and claims that span chapters in the original PDF.</p>
    <div className="flow-actions">
      {state.batchId != null ? <Button onClick={onReturnBatch}>Back to batch</Button> : <>
      <label className="mg-button mg-button-primary upload-button" htmlFor="section-pdfs">Choose smaller PDFs</label>
      <input id="section-pdfs" className="mg-u-sr-only" multiple type="file" accept="application/pdf,.pdf"
        disabled={state.batchBusy} onChange={event => {
          const files = Array.from(event.target.files || []);
          event.target.value = '';
          if (files.length) controller.selectFiles(files);
        }} />
      </>}
    </div>
    {!tooLong && <details><summary>Technical details</summary><p>{limit.reason}</p></details>}
  </section>;
}

/** Load the renderer with the results workspace; retain controller-owned results on failure. */
export function ReviewLoader(props) {
  if (props.state.report.limitReached) return <LimitNotice {...props} />;
  return <ReviewWorkspace {...props} />;
}

function ReviewWorkspace(props) {
  const [View, setView] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setFailed(false);
    import('./Review.jsx').then(module => {
      if (active) setView(() => module.Review);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, []);
  if (View) return <View {...props} />;
  if (failed) return <Notice title="Results interface unavailable" headingLevel="h1" variant="warning">
    <p>Your completed analysis is retained. Download it before reloading the page; reloading clears this browser session.</p>
    <Button onClick={() => props.controller.go("document")}>Back to PDF selection</Button>
    <Button onClick={() => downloadJson(props.state.report, 'pdf-signal-check-analysis.json')}>Download analysis JSON</Button>
  </Notice>;
  return <div><h1 id="flow-title" className="flow-title" tabIndex={-1}>{props.state.modelBusy ? "Checking your PDF" : "Loading your results"}</h1><Loader label="Loading the review interface…" /></div>;
}
