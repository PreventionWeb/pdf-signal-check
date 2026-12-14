// Shared with intake without importing either PDF parser into the main bundle.
export const LIMITS = Object.freeze({
  maxBytes: 50 * 1024 * 1024, maxPages: 1_200, maxOperators: 1_250_000, maxTextItems: 250_000,
  maxStructureVisits: 100_000, maxFeatureObjects: 125_000,
});

export const pageLimitLabel = LIMITS.maxPages.toLocaleString('en-US');

export class AnalysisLimitError extends Error {
  constructor(message, kind = 'complexity', maximum) {
    super(message);
    this.kind = kind;
    this.maximum = maximum;
  }
}
