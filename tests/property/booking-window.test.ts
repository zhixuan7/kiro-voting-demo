import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { isValidBookingWindow } from '../../shared/time';

// Feature: bookspace, Property 1: Booking window validity
// Validates: Requirements 5.2, 5.4, 5.5, 6.4, 6.5
const MIN = 60_000;
const BASE = Date.UTC(2025, 0, 1);

describe('Property 1: Booking window validity', () => {
  it('is valid iff not past, on a 30-minute boundary, allowed duration and ends by 8:00 PM', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 60 * 24 * 40 }), // now, minutes offset
        fc.integer({ min: 0, max: 60 * 24 * 40 }), // start, minutes offset
        fc.integer({ min: 0, max: 59 }), // seconds on start
        fc.oneof(fc.constantFrom(30, 60, 90, 120), fc.integer({ min: -10, max: 300 })),
        (nowMin, startMin, startSec, duration) => {
          const now = new Date(BASE + nowMin * MIN);
          const start = new Date(BASE + startMin * MIN + startSec * 1000);
          const klMinuteOfDay = (((startMin + 480) % 1440) + 1440) % 1440;
          const expected =
            start.getTime() >= now.getTime() &&
            startSec === 0 &&
            klMinuteOfDay % 30 === 0 &&
            [30, 60, 90, 120].includes(duration) &&
            klMinuteOfDay >= 480 &&
            klMinuteOfDay + duration <= 1200;
          expect(isValidBookingWindow(now, start, duration)).toBe(expected);
        },
      ),
      { numRuns: 500 },
    );
  });

  it('accepts a well-formed window biased towards valid cases', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 30 }),
        fc.integer({ min: 16, max: 39 }), // half-hour index from 8:00 (16) to 19:30 (39) in KL
        fc.constantFrom(30, 60, 90, 120),
        (dayOffset, halfHour, duration) => {
          const start = new Date(BASE + dayOffset * 1440 * MIN + (halfHour * 30 - 480) * MIN);
          const now = new Date(start.getTime() - 5 * MIN);
          const fits = halfHour * 30 + duration <= 1200;
          expect(isValidBookingWindow(now, start, duration)).toBe(fits);
        },
      ),
      { numRuns: 200 },
    );
  });
});
