import React, { useState } from 'react';
import { Textarea } from '@undrr/undrr-mangrove/components/Textarea.js';
import { Button, Select } from '../ui/react.jsx';
import { actions } from '../export/designer-handoff.js';
import { pairId } from './claim-evidence.js';

export function PairDecision({ pair, existing, onSave, onCancel, renderPassage }) {
  // Keep the original excerpt order when reopening a saved replacement.
  const selected = existing?.selected ?? [pair.a, pair.b];
  const [action, setAction] = useState(existing?.action ?? 'hold');
  const [side, setSide] = useState(existing?.side ?? '');
  const key = action === 'replace' ? action + side : action;
  const [notes, setNotes] = useState(existing ? { [key]: existing.note } : {});
  const note = notes[key] ?? '';
  const replacing = action === 'replace';
  const save = () => onSave({
    id: pairId(pair), result: { pair }, selected, action, note,
    side: replacing ? side : '',
    target: replacing ? 'Replace excerpt ' + side + ' only' : 'Both excerpts',
  });
  return <>
    <p>Both excerpts will go to the designer. Check whether the dates, groups and units agree before deciding.</p>
    {selected.map((passage, index) => renderPassage(passage, index + 1))}
    <Select id="claim-action" label="What should the designer do?" value={action}
      options={actions} onChange={event => setAction(event.target.value)} />
    {replacing && <Select id="claim-side" label="Which excerpt should change?" value={side}
      options={[{ value: '', label: 'Choose an excerpt' }, ...selected.map((p, i) => ({
        value: String(i + 1), label: 'Excerpt ' + (i + 1) + ' on page ' + p.page,
      }))]} onChange={event => setSide(event.target.value)} />}
    {(!replacing || side) && <Textarea id="author-note" value={note} rows={3} spellCheck={false}
      label={replacing ? 'Approved replacement wording' : action === 'keep' ? 'Note for the designer (optional)' : 'Question for the author'}
      onChange={event => setNotes({ ...notes, [key]: event.target.value })} />}
    <Button variant="primary" disabled={(replacing && !side) || (action !== 'keep' && !note.trim())}
      onClick={save}>{existing ? 'Update decision' : 'Add to designer handoff'}</Button>
    <Button onClick={onCancel}>Cancel</Button>
  </>;
}
