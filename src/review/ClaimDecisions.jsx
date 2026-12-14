import React, { useState } from 'react';
import { Button } from '../ui/react.jsx';
import { downloadBlob } from '../export/download.js';
import { safeFilename } from '../export/snapshot.js';
import { actions, designerHandoff } from '../export/designer-handoff.js';

export function ClaimDecisions({ file, items, onEdit, onRemove, editing, notice }) {
  const [removing, setRemoving] = useState(null);
  const download = () => {
    const blob = new Blob([designerHandoff(file, items)], { type: 'text/plain;charset=utf-8' });
    downloadBlob(blob, safeFilename(file.name) + '-designer-handoff.txt');
  };
  return <section className="claim-decisions" aria-labelledby="decisions-heading">
    <h3 id="decisions-heading" tabIndex={-1}>Designer handoff ({items.length})</h3>
    <p role="status">{notice}</p>
    {!items.length ? <p>Find a passage below, then add a decision for each claim.</p> : <>
      <p className="model-note">Only added decisions are included. Download before opening another PDF or reloading.</p>
      <Button variant="primary" onClick={download} disabled={!!editing}>Download designer handoff (.txt)</Button>
      {editing && <p>Update or cancel your edit below before downloading.</p>}
      <details>
        <summary>Review or edit decisions</summary>
        {items.map((item, index) => <div key={item.id} className="claim-decision">
          <strong>{actions.find(a => a.value === item.action).label}</strong>
          <p>{item.result.source ? `Summary, page ${item.result.source.page} · ${item.result.source.displayText || item.result.source.text}` : item.target}</p>
          {item.note && <p>{item.note}</p>}
          {item.selected.map((p, i) => <p key={i} className="model-note">{item.result.pair && `Excerpt ${i + 1} · `}Page {p.page} · {p.displayText || p.text}</p>)}
          <Button disabled={!!editing} onClick={() => { setRemoving(null); onEdit(item); }}>Edit decision {index + 1}</Button>
          {removing === item && !editing ? <>
            <Button onClick={() => { onRemove(item); setRemoving(null); }}>Confirm removal</Button>
            <Button onClick={() => setRemoving(null)}>Cancel</Button>
          </> : <Button disabled={!!editing} onClick={() => setRemoving(item)}>Remove decision {index + 1}</Button>}
        </div>)}
      </details>
    </>}
  </section>;
}
