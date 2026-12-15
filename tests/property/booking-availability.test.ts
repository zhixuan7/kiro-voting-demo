import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { getRoomAvailability } from '../../amplify/functions/booking/core';
import { expandSlots } from '../../shared/slots';
import { fromKualaLumpur } from '../../shared/time';
import { MemoryBookingStore } from '../support/memory-booking-store';
import { DAY, NOW, slotTime, windowArb } from '../support/booking-helpers';

// Feature: bookspace, Property 4: Availability and capacity filtering
// Validates: Requirements 5.6
describe('Property 4: Availability and capacity filtering', () => {
  it('a room is available iff capacity >= attendees and none of the requested slots are reserved', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.record({ id: fc.uuid(), capacity: fc.integer({ min: 1, max: 20 }) }), { minLength: 1, maxLength: 6 }),
        windowArb,
        fc.integer({ min: 1, max: 24 }),
        fc.array(fc.tuple(fc.nat(5), fc.integer({ min: 0, max: 26 })), { maxLength: 30 }),
        async (roomSpecs, [index, duration], attendees, reservations) => {
          const rooms = roomSpecs.map((r, i) => ({ id: `${r.id}-${i}`, name: `Room ${i}`, location: 'L1', capacity: r.capacity, amenities: [], active: 'true' }));
          const store = new MemoryBookingStore(rooms);
          for (const [roomIdx, slotIdx] of reservations) {
            const room = rooms[roomIdx % rooms.length];
            const slot = fromKualaLumpur(DAY, slotTime(slotIdx % 24))!.toISOString();
            store.slots.set(`${room.id}|${slot}`, 'b');
          }
          const start = fromKualaLumpur(DAY, slotTime(index))!;
          const wanted = expandSlots(start, duration);
          const result = await getRoomAvailability(store, NOW, { date: DAY, startTime: slotTime(index), durationMin: duration, attendees });
          expect(result).toHaveLength(rooms.length);
          for (const entry of result) {
            const room = rooms.find((r) => r.id === entry.roomId)!;
            const reserved = wanted.some((s) => store.slots.has(`${room.id}|${s}`));
            expect(entry.available).toBe(room.capacity >= attendees && !reserved);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
