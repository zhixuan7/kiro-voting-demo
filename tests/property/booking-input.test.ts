import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { bookingInputSchema } from '../../shared/schemas';
import { isValidBookingWindow } from '../../shared/time';

// Feature: bookspace, Property 2: Booking input validation
// Validates: Requirements 6.2, 6.3, 6.6, 6.7
const MIN = 60_000;
const BASE = Date.UTC(2025, 0, 1);
const now = new Date(BASE + 10 * 24 * 60 * MIN);

const emailArb = fc.oneof(
  fc
    .tuple(
      fc.stringMatching(/^[a-z0-9]{1,12}$/),
      fc.stringMatching(/^[a-z0-9]{1,12}$/),
      fc.constantFrom('com', 'my', 'io', 'co.uk'),
    )
    .map(([l, d, t]) => `${l}@${d}.${t}`),
  fc.stringMatching(/^[a-z0-9 @]{0,15}$/).filter((s) => !/^[a-z0-9]+@[a-z0-9]+\.[a-z]+$/.test(s)),
);
const isValidEmailOracle = (s: string) => /^[a-z0-9]{1,12}@[a-z0-9]{1,12}\.[a-z]{2,}(\.[a-z]{2,})?$/.test(s);

describe('Property 2: Booking input validation', () => {
  it('accepts iff attendees, email, text fields and window are all valid', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 16 }), // capacity
        fc.integer({ min: -2, max: 20 }), // attendees
        emailArb,
        fc.string({ maxLength: 130 }), // name
        fc.string({ maxLength: 150 }), // title
        fc.integer({ min: 9 * 24 * 60, max: 12 * 24 * 60 }), // start minute offset
        fc.constantFrom(30, 60, 90, 120, 45),
        (capacity, attendees, email, name, title, startMin, duration) => {
          const start = new Date(BASE + startMin * MIN);
          const input = {
            roomId: 'ocean-room',
            startTime: start.toISOString(),
            durationMin: duration,
            attendees,
            customerName: name,
            customerEmail: email,
            meetingTitle: title,
          };
          const expected =
            attendees >= 1 &&
            attendees <= capacity &&
            isValidEmailOracle(email) &&
            name.trim().length >= 1 &&
            name.trim().length <= 100 &&
            title.trim().length >= 1 &&
            title.trim().length <= 120 &&
            isValidBookingWindow(now, start, duration);
          const result = bookingInputSchema({ capacity }, now).safeParse(input);
          expect(result.success).toBe(expected);
        },
      ),
      { numRuns: 500 },
    );
  });

  it('accepts a known good input and returns the same result on repeat calls', () => {
    const start = new Date(Date.UTC(2025, 0, 12, 2, 0)); // 10:00 KL
    const input = {
      roomId: 'ocean-room',
      startTime: start.toISOString(),
      durationMin: 60,
      attendees: 4,
      customerName: 'Aisyah',
      customerEmail: 'aisyah@example.com',
      meetingTitle: 'Planning',
    };
    const a = bookingInputSchema({ capacity: 6 }, now).safeParse(input);
    const b = bookingInputSchema({ capacity: 6 }, now).safeParse(input);
    expect(a.success).toBe(true);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
