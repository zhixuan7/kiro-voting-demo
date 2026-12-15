import fc from 'fast-check';
import type { BookingDeps, CreateBookingArgs } from '../../amplify/functions/booking/core';
import { fromKualaLumpur } from '../../shared/time';
import { MemoryBookingStore, TEST_ROOMS } from './memory-booking-store';

/** 2030-01-01 08:00 in Kuala Lumpur. All generated bookings are on 2030-01-02, so never in the past. */
export const NOW = new Date('2030-01-01T00:00:00.000Z');
export const DAY = '2030-01-02';

export function slotTime(index: number): string {
  const m = 8 * 60 + index * 30;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
export const startIso = (index: number) => fromKualaLumpur(DAY, slotTime(index))!.toISOString();

/** Slot index 0..23 with a duration that ends by 8:00 PM. */
export const windowArb = fc
  .tuple(fc.integer({ min: 0, max: 23 }), fc.constantFrom(30, 60, 90, 120))
  .filter(([i, d]) => i * 30 + d <= 12 * 60);

export const roomIdArb = fc.constantFrom(...TEST_ROOMS.map((r) => r.id));

export function makeDeps(store = new MemoryBookingStore(TEST_ROOMS)): BookingDeps & { store: MemoryBookingStore } {
  let n = 0;
  let r = 0;
  return {
    store,
    now: () => NOW,
    newId: () => `booking-${++n}`,
    // Deterministic but varied so references do not collide.
    random: () => ((r = (r * 1103515245 + 12345 + n) % 2147483648) / 2147483648),
  };
}

export function bookingArgs(roomId: string, index: number, durationMin: number, key: string, extra: Partial<CreateBookingArgs> = {}): CreateBookingArgs {
  return {
    roomId,
    startTime: startIso(index),
    durationMin,
    attendees: 2,
    customerName: 'Alex Tan',
    customerEmail: 'alex@example.com',
    meetingTitle: 'Planning',
    idempotencyKey: key,
    ...extra,
  };
}
