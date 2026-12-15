import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createBooking, getRoomAvailability } from '../../amplify/functions/booking/core';
import { DAY, NOW, bookingArgs, makeDeps, roomIdArb, slotTime, windowArb } from '../support/booking-helpers';

// Feature: bookspace, Property 8: Availability responses are private
// Validates: Requirements 7.4
describe('Property 8: Availability responses are private', () => {
  it('contains no customer, title, owner or booking id data', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(roomIdArb, windowArb), { maxLength: 8 }),
        windowArb,
        async (existing, [index, duration]) => {
          const deps = makeDeps();
          const secrets = ['Zelda Q. Customer', 'zelda.secret@example.org', 'Confidential Merger Talk', 'owner-secret-identity'];
          for (const [i, [room, [si, sd]]] of existing.entries()) {
            await createBooking(
              deps,
              secrets[3],
              bookingArgs(room, si, sd, `key-${i}-aaaaaaaa`, { customerName: secrets[0], customerEmail: secrets[1], meetingTitle: secrets[2] }),
            ).catch(() => undefined);
          }
          const result = await getRoomAvailability(deps.store, NOW, { date: DAY, startTime: slotTime(index), durationMin: duration, attendees: 1 });
          const json = JSON.stringify(result);
          for (const s of secrets) expect(json).not.toContain(s);
          for (const id of deps.store.bookings.keys()) expect(json).not.toContain(id);
          for (const entry of result) expect(Object.keys(entry).sort()).toEqual(['available', 'reason', 'roomId']);
        },
      ),
      { numRuns: 100 },
    );
  });
});
