import React from "react";
import { Card, Button } from "../ui/react.jsx";
import { identitySavedValues } from "./identity-values.js";
import { wordDiff, changedWords } from "./diff.js";

import { DiffText as Marked } from "./DiffText.jsx";
export function IdentityComparison({ kind, report, onInspect }) {
  const result =
      kind === "title" ? report.metadataConsistency : report.authorConsistency,
    evidence =
      kind === "title"
        ? result?.publicationCandidates || []
        : result?.evidence || [];
  const saved = identitySavedValues(kind, report);
  const property = kind === 'title' ? 'document title' : 'author names';
  // One saved value against the first page candidate: mark the words that differ on both sides.
  const diff = saved.values.length === 1 && evidence[0]?.text ? wordDiff(saved.values[0].value, evidence[0].text) : null;
  const marked = diff?.changed && diff.comparable ? diff : null;
  return (
    <div className="identity-comparison">
      <Card className="identity-source identity-saved">
        <h3>Saved {property}</h3>
        {saved.values.length > 1 && <p>The PDF contains different saved versions. Compare each with the publication{kind === 'title' ? '; language versions may be intentional' : ''}.</p>}
        {saved.values.map((item, i) => <div className="comparison-evidence" key={i}>
          {saved.values.length > 1 && <h4>Saved version {i + 1}</h4>}
          <p className="identity-saved-value">{marked ? <Marked tokens={marked.left} /> : item.value}</p>
          {marked && <p className="mg-u-sr-only">Words that differ from the page: {[changedWords(marked.left), changedWords(marked.right)].filter(Boolean).join(" versus ")}.</p>}
        </div>)}
        {!saved.values.length && <p>{kind === 'title' ? 'No document title was found' : 'No author names were found'} in the PDF’s document properties.</p>}
      </Card>
      <Card className="identity-source identity-publication">
        <h3>{kind === 'title' ? 'Possible title found on the page' : 'Possible author names found on the page'}</h3>
        {evidence.slice(0, 8).map((item, i) => (
          <div className="comparison-evidence" key={i}>
            <small>Page {item.page}</small>
            <Button
              className="location-button"
              onClick={() =>
                onInspect({
                  ...item,
                  keys: item.keys || [item.key].filter(Boolean),
                  blockIds: item.blockIds || (item.id != null ? [item.id] : []),
                })
              }
            >
              {marked && i === 0 ? <Marked tokens={marked.right} /> : item.text}
            </Button>
          </div>
        ))}
        {!evidence.length && (
          <p className="identity-unavailable">
            No {kind === 'title' ? 'possible title' : 'possible author line'} was found on the first page. Compare the saved information with the PDF yourself.
          </p>
        )}
        {evidence.length > 8 && (
          <p className="model-note">
            {evidence.length - 8} additional candidates are in the full evidence
            report.
          </p>
        )}
      </Card>

    </div>
  );
}
