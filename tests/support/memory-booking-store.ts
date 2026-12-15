import type { BookingRecord, BookingStore, ReserveInput, ReserveResult, RoomRecord } from '../../amplify/functions/booking/core';

/** In-memory model of the booking tables with all-or-nothing transaction semantics and conditional puts. */
export class MemoryBookingStore implements BookingStore {
  rooms = new Map<string, RoomRecord>();
  bookings = new Map<string, BookingRecord>();
  /** key: `${roomId}|${slotStartTime}` -> bookingId */
  slots = new Map<string, string>();
  /** idempotency and reference items */
  idempotency = new Map<string, string>();

  constructor(rooms: RoomRecord[] = []) {
    for (const r of rooms) this.rooms.set(r.id, r);
  }

  async listRooms() {
    return [...this.rooms.values()].filter((r) => r.active === 'true').sort((a, b) => a.name.localeCompare(b.name));
  }
  async getRoom(id: string) {
    return this.rooms.get(id);
  }
  async reservedSlots(roomId: string, fromIso: string, toIso: string) {
    return [...this.slots.keys()]
      .map((k) => k.split('|'))
      .filter(([r, s]) => r === roomId && s >= fromIso && s <= toIso)
      .map(([, s]) => s);
  }
  async reserve({ booking, slots, idempotencyKey }: ReserveInput): Promise<ReserveResult> {
    const existing = this.idempotency.get(idempotencyKey);
    if (existing) return { status: 'DUPLICATE', bookingId: existing };
    if (this.idempotency.has(`ref#${booking.bookingReference}`)) return { status: 'REFERENCE_TAKEN' };
    if (this.bookings.has(booking.id)) throw new Error('duplicate booking id');
    if (slots.some((s) => this.slots.has(`${booking.roomId}|${s}`))) return { status: 'SLOT_TAKEN' };
    // Commit phase: nothing above mutated state.
    this.idempotency.set(idempotencyKey, booking.id);
    this.idempotency.set(`ref#${booking.bookingReference}`, booking.id);
    this.bookings.set(booking.id, booking);
    for (const s of slots) this.slots.set(`${booking.roomId}|${s}`, booking.id);
    return { status: 'CREATED' };
  }
  async getBooking(id: string) {
    return this.bookings.get(id);
  }
  async listBookingsByOwner(owner: string) {
    return [...this.bookings.values()].filter((b) => b.ownerIdentity === owner);
  }
  snapshot() {
    return JSON.stringify([[...this.bookings], [...this.slots], [...this.idempotency]]);
  }
}

export const TEST_ROOMS: RoomRecord[] = [
  { id: 'ocean-room', name: 'Ocean Room', location: 'Level 12', capacity: 6, amenities: [], active: 'true' },
  { id: 'forest-room', name: 'Forest Room', location: 'Level 12', capacity: 10, amenities: [], active: 'true' },
  { id: 'sky-lounge', name: 'Sky Lounge', location: 'Level 15', capacity: 4, amenities: [], active: 'true' },
];
