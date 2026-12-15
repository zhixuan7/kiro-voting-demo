import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { percentages } from '../../shared/percentages';
import { FEATURE_IDS } from '../../shared/features';

// Feature: bookspace, Property 10: Percentage calculation
// Validates: Requirements 9.5, 9.6
const countsArb = fc.record({
  FAVOURITE: fc.nat(100_000),
  DARK_MODE: fc.nat(100_000),
  SHARE: fc.nat(100_000),
});

describe('Property 10: Percentage calculation', () => {
  it('is finite, within 0-100, zero for no votes, rounded to 1 dp and sums to 100 within 0.15', () => {
    fc.assert(
      fc.property(countsArb, (counts) => {
        const p = percentages(counts);
        const total = counts.FAVOURITE + counts.DARK_MODE + counts.SHARE;
        let sum = 0;
        for (const id of FEATURE_IDS) {
          expect(Number.isFinite(p[id])).toBe(true);
          expect(p[id]).toBeGreaterThanOrEqual(0);
          expect(p[id]).toBeLessThanOrEqual(100);
          if (total === 0) expect(p[id]).toBe(0);
          else expect(p[id]).toBeCloseTo(Math.round((counts[id] / total) * 1000) / 10, 9);
          sum += p[id];
        }
        if (total > 0) expect(Math.abs(sum - 100)).toBeLessThanOrEqual(0.15 + 1e-9);
      }),
      { numRuns: 500 },
    );
  });
});
