import React from "react";
import { orderComparisonData, orderReviewPage } from "./order-comparison.js";
import { Button } from "../ui/react.jsx";
import { HelpLabel } from "../help/Help.jsx";

export function OrderComparison({ report, onInspect }) {
  const data = orderComparisonData(report);
  const reviewPage = orderReviewPage(report, data);
  const recoveredTaggedText = report.pages?.some(page => page.logicalBlocks?.some(block => block.text?.trim()));
  if (!recoveredTaggedText) return null;
  return (
    <section className="order-map">
      <h3 className="order-map-heading">{data.available ? `Page ${data.page}` : 'Reading order'}</h3>
      {!data.available ? (
        <div className="order-map-unavailable">
          <p>Open the page to see the order in the PDF’s tags.</p>
        </div>
      ) : (
        <>
          <div className="order-map-lanes">
            {[
              [
                "tagged",
                "Order in the PDF’s tags",
                "Screen readers may follow this order.",
                data.tagged,
              ],
              [
                "drawing",
                "Order the text is drawn",
                data.anomalyLane === "drawing" ? "Some tools extract text in this order." : "Usually close to the visual order, but not guaranteed.",
                data.drawing,
              ],
            ].map(([kind, label, description, entries]) => (
              <section
                className={`order-map-lane order-map-${kind}`}
                key={kind}
              >
                <h4 className="order-map-label">{label}</h4>
                <p className="order-map-description">{description}</p>
                <ul className="order-map-cards">
                  {entries.map((entry, index) => {
                    const anomaly =
                      kind === (data.anomalyLane || "tagged") &&
                      data.anomalies.find((a) => a.to === entry.key);
                    return (
                      <li
                        key={entry.key}
                        className={`order-map-card ${anomaly ? "order-map-card-anomaly" : ""}`}
                      >
                        {index > 0 && (
                          <span
                            className={`order-map-arrow ${anomaly ? "order-map-arrow-anomaly" : ""}`}
                            aria-hidden="true"
                          >
                            →
                          </span>
                        )}
                        {data.numbered && (
                          <span className="order-map-step">{entry.step}</span>
                        )}
                        <span className="order-map-text">
                          {entry.shortText}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
          {data.anomalies.map((a) => (
            <p key={a.to} className="order-map-anomaly">
              {a.plain || a.text}
            </p>
          ))}
          {data.omittedItems > 0 && (
            <p className="order-map-omissions">
              {data.omittedItems} additional items are in the full evidence.
            </p>
          )}
        </>
      )}
      <Button variant="primary" onClick={() => onInspect({ page: reviewPage, label: 'Recovered reading order', overlay: 'order' })}>Show reading order on page {reviewPage}</Button>
    </section>
  );
}

/** Recovered sequences and detector reasons: technical evidence behind the plain comparison. */
export function OrderTechnical({ report, onInspect }) {
  const data = orderComparisonData(report);
  const recoveredTaggedText = report.pages?.some(page => page.logicalBlocks?.some(block => block.text?.trim()));
  return (
    <section className="order-technical">
      <h3>Recovered reading order</h3>
      <p className="model-note">Neither recovered sequence proves the intended visual reading order.</p>
        {!data.available && <p>{recoveredTaggedText ? 'A comparison diagram requires a supported reading-order concern with matching, located headings in both sequences. This finding does not provide such a comparison.' : 'Structure labels may be missing, empty or unrecoverable by this tool; the absence of a diagram does not establish which.'}</p>}
        {report.readingOrder?.findings?.map((f, i) => (
          <p key={i} className="order-anomaly">
            Page {f.page}: {f.reason}
          </p>
        ))}
        <div className="sequence-comparison">
          {[
            ["logicalBlocks", "Tag-tree order", "taggedOrder"],
            ["blocks", "Content-stream text", "contentStream"],
          ].map(([field, label, topic]) => (
            <div key={field}>
              <HelpLabel as="h4" topic={topic}>
                {label}
              </HelpLabel>
              {report.pages?.slice(0, 3).flatMap((page) =>
                (page[field] || []).slice(0, 30).map((b, i) => (
                  <p
                    className="comparison-evidence"
                    key={`${page.number}-${i}`}
                  >
                    <small>
                      Page {page.number}
                      {b.role ? `, ${b.role}` : ""}
                    </small>
                    <button
                      type="button"
                      className="mg-button mg-button-secondary mg-button-outline location-button"
                      onClick={() =>
                        onInspect({
                          ...b,
                          page: page.number,
                          keys: b.keys || [b.key].filter(Boolean),
                          blockIds: b.id != null ? [b.id] : [],
                        })
                      }
                    >
                      {b.text}
                    </button>
                  </p>
                )),
              )}
            </div>
          ))}
        </div>
        <p className="model-note">
          Bounded recovered text. The detailed JSON preserves full available
          evidence.
        </p>
          </section>
  );
}
