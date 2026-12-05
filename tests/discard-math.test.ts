import { describe, expect, it } from 'vitest';
import { discardMarker, isMatch, pointsLost, summarizeDiscards, type DiscardReview } from '../src/ui/discardMath';

const r = (chosen: number, best: number, equities: number[]): DiscardReview => ({ chosen, best, equities });

describe('discard review math', () => {
  it('computes points lost versus the best discard', () => {
    expect(pointsLost(r(1, 0, [0.6, 0.5, 0.4]))).toBeCloseTo(10);
    expect(pointsLost(r(0, 0, [0.6, 0.5, 0.4]))).toBe(0);
  });
  it('treats the best or a within-2-points discard as a match', () => {
    expect(isMatch(r(0, 0, [0.6, 0.5, 0.4]))).toBe(true);
    expect(isMatch(r(1, 0, [0.6, 0.585, 0.4]))).toBe(true);
    expect(isMatch(r(1, 0, [0.6, 0.5, 0.4]))).toBe(false);
  });
  it('summarizes matches and average loss', () => {
    const s = summarizeDiscards([r(0, 0, [0.6, 0.5, 0.4]), r(2, 0, [0.6, 0.5, 0.4])]);
    expect(s.count).toBe(2);
    expect(s.matched).toBe(1);
    expect(s.avgLost).toBeCloseTo(10);
  });
  it('handles no discards', () => {
    expect(summarizeDiscards([])).toEqual({ count: 0, matched: 0, avgLost: 0 });
  });
  it('formats row markers', () => {
    expect(discardMarker(r(0, 0, [0.6, 0.5]))).toBe('discard ✓');
    expect(discardMarker(r(1, 0, [0.6, 0.51]))).toBe('discard −9%');
  });
});
