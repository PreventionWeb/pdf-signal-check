import React from 'react';
import { formatBytes } from "../ui/progress.js";

/** Contained Mangrove hero: outcome headline, small filename, where to start, a receipt with the scope caveat, and the report downloads. */
export function ResultHero({ comparisons, hasSummaryClaims, revisionStatus, hasSuggestions, overview, titleId, file, exports }) {
  return <section className="mg-hero mg-hero--split mg-hero--contained result-hero" aria-labelledby={titleId}>
    <div className="mg-hero__split-grid">
    <div className="mg-hero__content">
      <h1 id={titleId} className="mg-hero__title flow-title" tabIndex={-1}>{overview.headline}</h1>
      {file && <p className="result-hero-file">{file.name}, {formatBytes(file.size)}</p>}
      {hasSummaryClaims && !overview.counts.fix && !overview.counts.check && <p className="result-hero-lead">The automatic checks don’t verify the facts. Review the summary claims before publishing.</p>}
      {revisionStatus && <p className="result-hero-lead">Your revision review — {revisionStatus}. These verdicts are separate from the score.</p>}
      {overview.nextStep && <p className="result-hero-lead">{overview.nextStep}</p>}
      {overview.checkedWith && <p className="result-hero-receipt">{overview.checkedWith}{overview.scope ? ` ${overview.scope}` : ""}</p>}
      {hasSuggestions && <p className="result-hero-receipt">AI found related passages with different figures. Open <strong>Check a claim</strong> to compare them. These suggestions don’t affect the score.</p>}
      {comparisons}
      {exports}
    </div>
    </div>
  </section>;
}
