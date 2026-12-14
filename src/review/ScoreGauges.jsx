import React from "react";

const RADIUS = 26, CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const auditMark = score => score == null ? "Not checked" : score >= 1 ? "Passed" : score <= 0 ? "Not passed" : `Partly (${Math.round(score * 100)}%)`;
const BAND_WORDS = { good: "Good", average: "Needs work", poor: "Poor" };

/** One Lighthouse-style ring: red below 50, amber below 90, green from 90. The bonus ring keeps one neutral colour: it is never a defect. */
function Gauge({ category, large = false, bonus = false, caption }) {
  const { score, band, label } = category;
  const dash = score == null ? 0 : CIRCUMFERENCE * score / 100;
  return <figure className={`score-gauge score-gauge--${bonus ? "bonus" : band || "none"} ${large ? "score-gauge--large" : ""}`}>
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <circle className="score-gauge-track" cx="32" cy="32" r={RADIUS} />
      <circle className="score-gauge-value" cx="32" cy="32" r={RADIUS} strokeDasharray={`${dash} ${CIRCUMFERENCE}`} transform="rotate(-90 32 32)" />
      <text x="32" y="33" dominantBaseline="central" textAnchor="middle">{score ?? "–"}</text>
    </svg>
    <figcaption><span className="mg-u-sr-only">{label}{bonus ? " bonus" : ""} score: {score ?? "not available"} out of 100. </span>{!large && <span aria-hidden="true">{caption || label}</span>}</figcaption>
  </figure>;
}

/** Overall score as the lead, the three category rings and the bonus in one even row, with the checks behind them one click away. */
export function ScoreGauges({ scores, counts }) {
  if (!scores) return null;
  // The number describes the PDF checks. A green headline must not imply
  // publication clearance while the editor has work in Fix or Check.
  const pending = (counts?.fix || 0) + (counts?.check || 0);
  const review = scores.band === 'good' && pending > 0;
  const excluded = scores.categories.flatMap(category => category.audits.filter(audit => audit.score == null));
  const overall = { id: "overall", label: "Overall", score: scores.overall, band: review ? "pending" : scores.band };
  return <section className="score-gauges" aria-labelledby="score-gauges-title">
    <div className="score-gauges-lead">
      <Gauge category={overall} large />
      <div className="score-gauges-lead-text">
        <h2 id="score-gauges-title" className="score-gauges-title">PDF score{review ? " · Review needed" : overall.band ? <span className={`score-gauges-band score-gauges-band--${overall.band}`}>, {BAND_WORDS[overall.band]}</span> : null}</h2>
        <p className="model-note">{review && <strong>{pending === 1 ? '1 item needs' : `${pending} items need`} attention before publishing. </strong>}Based on {scores.decided} of {scores.total} checks. The score cannot verify facts or certify accessibility.</p>
      </div>
    </div>
    {excluded.length > 0 && <details className="score-gauges-detail">
      <summary>Why {excluded.length} {excluded.length === 1 ? 'check was' : 'checks were'} left out</summary>
      <p className="model-note">These checks didn’t apply or couldn’t give a result. They don’t count as passes or failures.</p>
      <ul>{excluded.map(audit => <li key={audit.id}>{audit.label}</li>)}</ul>
    </details>}
    <div className="score-gauges-row">
      {scores.categories.map(category => <Gauge key={category.id} category={review && category.band === "good" ? { ...category, band: "pending" } : category} />)}
      <div className="score-gauges-bonus">
        <Gauge category={scores.bonus} bonus caption={<><span className="score-gauges-bonus-eyebrow">Bonus</span>Reuse</>} />
      </div>
    </div>
    <p className="model-note">“Consistency” covers selected checks and can miss conflicting figures. “AI and search” measures how easily tools can use this PDF, even when AI checks are off.</p>
    <details className="score-gauges-detail">
      <summary>How the scores are worked out</summary>
      <p className="model-note">The overall score averages People, AI and search, and Consistency. Each category uses weighted checks and leaves out undecided results. “Reuse” covers extras like bookmarks and links. It doesn’t affect the overall score. The weights are this tool’s judgement, not a standard.</p>
      {[...scores.categories, scores.bonus].map(category => <section key={category.id}>
        <h3>{category.label}{category.score != null ? `: ${category.score}` : ""}</h3>
        <ul>{category.audits.map(audit => <li key={audit.id}><span>{audit.label}</span> <span className={`score-audit score-audit--${audit.score == null ? "none" : audit.score >= 1 ? "pass" : audit.score <= 0 ? "fail" : "partial"}`}>{auditMark(audit.score)}</span></li>)}</ul>
      </section>)}
    </details>
  </section>;
}
