/** Pure helpers for the discard review. Equities are fractions 0..1; "points" are percentage points. */
export interface DiscardReview {
  chosen: number;
  best: number;
  /** Equity of keeping the other two after discarding each card, by hole index. */
  equities: number[];
  /** Text of the discarded card, e.g. "7♣". Only ever shown to the player who discarded it. */
  card?: string;
}

/** A discard counts as good when it is the suggested one or within this many equity points of it. */
export const MATCH_TOLERANCE_POINTS = 2;

/** Equity points lost versus the best discard (never negative). */
export function pointsLost(r: DiscardReview): number {
  const best = r.equities[r.best];
  const got = r.equities[r.chosen];
  if (best === undefined || got === undefined) return 0;
  return Math.max(0, (best - got) * 100);
}

export function isMatch(r: DiscardReview): boolean {
  return r.chosen === r.best || pointsLost(r) <= MATCH_TOLERANCE_POINTS;
}

export function summarizeDiscards(reviews: readonly DiscardReview[]): { count: number; matched: number; avgLost: number } {
  const count = reviews.length;
  if (count === 0) return { count: 0, matched: 0, avgLost: 0 };
  const matched = reviews.filter(isMatch).length;
  const avgLost = reviews.reduce((a, r) => a + pointsLost(r), 0) / count;
  return { count, matched, avgLost };
}

/** Short row marker: "discard ✓" or "discard −9%". */
export function discardMarker(r: DiscardReview): string {
  return isMatch(r) ? 'discard ✓' : `discard −${Math.round(pointsLost(r))}%`;
}
