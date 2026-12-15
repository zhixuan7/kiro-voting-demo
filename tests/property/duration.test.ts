import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { sessionInputSchema } from '../../shared/schemas';

// Feature: bookspace, Property 17: Duration validation
// Validates: Requirements 15.1, 15.3
describe('Property 17: Duration validation', () => {
  it('accepts an integer duration iff 1 <= d <= 60', () => {
    fc.assert(
      fc.property(fc.integer({ min: -1000, max: 1000 }), (d) => {
        const result = sessionInputSchema.safeParse({ sessionName: 'Round', durationMinutes: d });
        expect(result.success).toBe(d >= 1 && d <= 60);
      }),
      { numRuns: 500 },
    );
  });

  it('rejects non-integer and non-finite durations', () => {
    for (const d of [0.5, 1.5, NaN, Infinity, -Infinity]) {
      expect(sessionInputSchema.safeParse({ sessionName: 'Round', durationMinutes: d }).success).toBe(false);
    }
  });
});
