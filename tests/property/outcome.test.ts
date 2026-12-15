import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { computeOutcome } from '../../shared/outcome';
import { FEATURE_IDS } from '../../shared/features';
import { percentages } from '../../shared/percentages';

// Feature: bookspace, Property 14: Outcome computation
// Validates: Requirements 13.1, 13.3, 13.4, 13.8
const countsArb = fc.record({
  FAVOURITE: fc.nat(50),
  DARK_MODE: fc.nat(50),
  SHARE: fc.nat(50),
});

describe('Property 14: Outcome computation', () => {
  it('returns NO_VOTES, TIE or WINNER consistent with the counts', () => {
    fc.assert(
      fc.property(countsArb, (counts) => {
        const total = counts.FAVOURITE + counts.DARK_MODE + counts.SHARE;
        const max = Math.max(counts.FAVOURITE, counts.DARK_MODE, counts.SHARE);
        const leaders = FEATURE_IDS.filter((id) => counts[id] === max);
        const outcome = computeOutcome(counts);
        expect(outcome.totalVotes).toBe(total);
        if (total === 0) {
          expect(outcome.status).toBe('NO_VOTES');
          expect(outcome.winner).toBeUndefined();
        } else if (leaders.length >= 2) {
          expect(outcome.status).toBe('TIE');
          expect(outcome.winner).toBeUndefined();
          expect([...(outcome.tied ?? [])].sort()).toEqual([...leaders].sort());
        } else {
          expect(outcome.status).toBe('WINNER');
          expect(outcome.winner?.featureId).toBe(leaders[0]);
          expect(outcome.winner?.votes).toBe(max);
          expect(outcome.winner?.percentage).toBe(percentages(counts)[leaders[0]]);
        }
      }),
      { numRuns: 500 },
    );
  });
});
