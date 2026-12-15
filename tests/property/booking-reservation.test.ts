import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createBooking } from '../../amplify/functions/booking/core';
import { expandSlots } from '../../shared/slots';
import { bookingArgs, makeDeps, roomIdArb, startIso, windowArb } from '../support/booking-helpers';

// Feature: bookspace, Property 5: Booking reservation is atomic and exclusive
// Validates: Requirements 6.9, 6.10, 6.11
const requestArb = fc.record({ room: roomIdArb, window: windowArb });

describe('Property 5: Booking reservation is atomic and exclusive', () => {
  it('never double-books a slot, accepted bookings hold all slots, rejected ones change nothing (sequential)', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(requestArb, { minLength: 1, maxLength: 15 }), async (requests) => {
        const deps = makeDeps();
        const accepted: { room: string; slots: string[]; id: string }[] = [];
        for (const [i, req] of requests.entries()) {
          const [index, duration] = req.window;
          const before = deps.store.snapshot();
          try {
            const view = await createBooking(deps, `owner-${i}`, bookingArgs(req.room, index, duration, `key-${i}-aaaaaaaa`));
            accepted.push({ room: req.room, slots: expandSlots(startIso(index), duration), id: view.id });
          } catch (e) {
            expect((e as Error).message).toContain('SLOT_TAKEN');
            expect(deps.store.snapshot()).toBe(before);
          }
        }
        const held = new Map<string, string>();
        for (const b of accepted) {
          for (const s of b.slots) {
            const key = `${b.room}|${s}`;
            expect(held.has(key)).toBe(false);
            held.set(key, b.id);
            expect(deps.store.slots.get(key)).toBe(b.id);
          }
        }
        expect(deps.store.slots.size).toBe(held.size);
      }),
      { numRuns: 100 },
    );
  });

  it('among concurrent overlapping requests for one room at most one is accepted', async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 0, max: 20 }), fc.integer({ min: 2, max: 6 }), async (index, n) => {
        const deps = makeDeps();
        const results = await Promise.allSettled(
          Array.from({ length: n }, (_, i) => createBooking(deps, `owner-${i}`, bookingArgs('ocean-room', index, 60, `key-${i}-aaaaaaaa`))),
        );
        expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
        expect(deps.store.bookings.size).toBe(1);
      }),
      { numRuns: 100 },
    );
  });
});
