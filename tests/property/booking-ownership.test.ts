import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { AppError } from '../../amplify/functions/common/errors';
import { getBookingConfirmation, getMyBookings, type BookingRecord } from '../../amplify/functions/booking/core';
import { ownerIdentity } from '../../amplify/functions/common/auth';
import { MemoryBookingStore, TEST_ROOMS } from '../support/memory-booking-store';

// Feature: bookspace, Property 7: Booking ownership isolation
// Validates: Requirements 7.1, 7.2, 7.3, 7.5
const ownerArb = fc.constantFrom('guest-a', 'guest-b', 'guest-c');

function record(id: string, owner: string, n: number): BookingRecord {
  const ts = new Date(Date.UTC(2030, 0, 1, 0, n)).toISOString();
  return {
    id, bookingReference: `BS-${id}`, roomId: 'ocean-room', meetingTitle: 't', customerName: 'n', customerEmail: 'e@x.co',
    ownerIdentity: owner, startTime: ts, endTime: ts, attendees: 1, status: 'CONFIRMED', createdAt: ts, updatedAt: ts,
  };
}

describe('Property 7: Booking ownership isolation', () => {
  it('getMyBookings returns exactly the caller bookings and foreign ids look nonexistent', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(ownerArb, { maxLength: 20 }), ownerArb, async (owners, caller) => {
        const store = new MemoryBookingStore(TEST_ROOMS);
        owners.forEach((o, i) => store.bookings.set(`b${i}`, record(`b${i}`, o, i)));
        const mine = await getMyBookings(store, caller);
        const expected = owners.map((o, i) => [o, `b${i}`] as const).filter(([o]) => o === caller).map(([, id]) => id);
        expect(mine.map((b) => b.id).sort()).toEqual(expected.sort());
        for (const [i, o] of owners.entries()) {
          if (o === caller) {
            expect((await getBookingConfirmation(store, caller, `b${i}`)).id).toBe(`b${i}`);
          } else {
            const foreign = await getBookingConfirmation(store, caller, `b${i}`).catch((e) => e);
            const missing = await getBookingConfirmation(store, caller, 'does-not-exist').catch((e) => e);
            expect(foreign).toBeInstanceOf(AppError);
            expect(foreign.message).toBe(missing.message);
          }
        }
      }),
      { numRuns: 100 },
    );
  });

  it('owner identity comes only from the auth context, never from request arguments', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1 }), (identityId) => {
        expect(ownerIdentity({ cognitoIdentityId: identityId })).toBe(identityId);
        expect(ownerIdentity({ sub: identityId })).toBe(identityId);
      }),
      { numRuns: 100 },
    );
    expect(() => ownerIdentity(undefined)).toThrow();
  });
});
