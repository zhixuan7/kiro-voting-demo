import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createBooking } from '../../amplify/functions/booking/core';
import { bookingArgs, makeDeps, roomIdArb, windowArb } from '../support/booking-helpers';

// Feature: bookspace, Property 6: Booking submission idempotence
// Validates: Requirements 6.12
describe('Property 6: Booking submission idempotence', () => {
  it('N submissions with the same owner and key yield one booking, one slot set and one reference', async () => {
    await fc.assert(
      fc.asyncProperty(roomIdArb, windowArb, fc.integer({ min: 1, max: 6 }), fc.string({ minLength: 8, maxLength: 40 }), async (room, [index, duration], n, key) => {
        const deps = makeDeps();
        const views = [];
        for (let i = 0; i < n; i++) views.push(await createBooking(deps, 'owner-1', bookingArgs(room, index, duration, key)));
        expect(deps.store.bookings.size).toBe(1);
        expect(deps.store.slots.size).toBe(duration / 30);
        expect(new Set(views.map((v) => v.bookingReference)).size).toBe(1);
        expect(new Set(views.map((v) => v.id)).size).toBe(1);
      }),
      { numRuns: 100 },
    );
  });
});
