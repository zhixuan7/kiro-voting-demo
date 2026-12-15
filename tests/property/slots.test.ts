import fc from 'fast-check';
import { describe, it } from 'vitest';
import { expect } from 'vitest';
import { expandSlots } from '../../shared/slots';

// Feature: bookspace, Property 3: Slot expansion
// Validates: Requirements 6.8
const MIN = 60_000;

describe('Property 3: Slot expansion', () => {
  it('returns duration/30 distinct increasing slots from start to end', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100_000 }), fc.constantFrom(30, 60, 90, 120), (halfHours, duration) => {
        const startMs = Date.UTC(2025, 0, 1) + halfHours * 30 * MIN;
        const slots = expandSlots(new Date(startMs), duration);
        expect(slots).toHaveLength(duration / 30);
        expect(new Set(slots).size).toBe(slots.length);
        expect(slots[0]).toBe(new Date(startMs).toISOString());
        const times = slots.map((s) => new Date(s).getTime());
        for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBe(30 * MIN);
        expect(times[times.length - 1] + 30 * MIN).toBe(startMs + duration * MIN);
      }),
      { numRuns: 200 },
    );
  });
});
