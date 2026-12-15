import { bookingInputSchema } from '../../../shared/schemas';
import { expandSlots } from '../../../shared/slots';
import { bookingWindowIssues, fromKualaLumpur } from '../../../shared/time';
import { AppError } from '../common/errors';

export interface RoomRecord {
  id: string;
  name: string;
  description?: string;
  location: string;
  capacity: number;
  amenities: string[];
  imageUrl?: string;
  active: string;
}

export interface BookingRecord {
  id: string;
  bookingReference: string;
  roomId: string;
  meetingTitle: string;
  customerName: string;
  customerEmail: string;
  ownerIdentity: string;
  startTime: string;
  endTime: string;
  attendees: number;
  status: 'CONFIRMED';
  createdAt: string;
  updatedAt: string;
}

export type ReserveResult =
  | { status: 'CREATED' }
  | { status: 'SLOT_TAKEN' }
  | { status: 'REFERENCE_TAKEN' }
  | { status: 'DUPLICATE'; bookingId: string };

export interface ReserveInput {
  booking: BookingRecord;
  slots: string[];
  /** Already scoped to the owner: `ownerIdentity#idempotencyKey`. */
  idempotencyKey: string;
}

/** Persistence port. `reserve` must be one atomic transaction: all items are written or none are. */
export interface BookingStore {
  listRooms(): Promise<RoomRecord[]>;
  getRoom(id: string): Promise<RoomRecord | undefined>;
  /** Reserved slot start times (ISO) for the room within [fromIso, toIso] inclusive. */
  reservedSlots(roomId: string, fromIso: string, toIso: string): Promise<string[]>;
  reserve(input: ReserveInput): Promise<ReserveResult>;
  getBooking(id: string): Promise<BookingRecord | undefined>;
  listBookingsByOwner(owner: string): Promise<BookingRecord[]>;
}

export interface RoomView {
  id: string;
  name: string;
  description?: string;
  location: string;
  capacity: number;
  amenities: string[];
  imageUrl?: string;
}

export interface AvailabilityEntry {
  roomId: string;
  available: boolean;
  reason: 'CAPACITY' | 'BOOKED' | null;
}

export interface BookingView {
  id: string;
  bookingReference: string;
  roomId: string;
  roomName: string;
  meetingTitle: string;
  customerName: string;
  customerEmail: string;
  startTime: string;
  endTime: string;
  attendees: number;
  status: string;
  createdAt: string;
}

export interface CreateBookingArgs {
  roomId: string;
  startTime: string;
  durationMin: number;
  attendees: number;
  customerName: string;
  customerEmail: string;
  meetingTitle: string;
  idempotencyKey: string;
}

const REFERENCE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const REFERENCE_ATTEMPTS = 5;

export function generateReference(random: () => number = Math.random): string {
  let out = 'BS-';
  for (let i = 0; i < 8; i++) out += REFERENCE_ALPHABET[Math.floor(random() * REFERENCE_ALPHABET.length) % REFERENCE_ALPHABET.length];
  return out;
}

const toRoomView = (r: RoomRecord): RoomView => ({
  id: r.id,
  name: r.name,
  description: r.description,
  location: r.location,
  capacity: r.capacity,
  amenities: r.amenities,
  imageUrl: r.imageUrl,
});

export async function listRooms(store: BookingStore): Promise<RoomView[]> {
  return (await store.listRooms()).map(toRoomView);
}

export interface AvailabilityArgs {
  date: string;
  startTime: string;
  durationMin: number;
  attendees: number;
}

/** Returns only room id, availability and a reason code. No booking or customer data is ever included. */
export async function getRoomAvailability(
  store: BookingStore,
  now: Date,
  args: AvailabilityArgs,
): Promise<AvailabilityEntry[]> {
  const start = fromKualaLumpur(args.date, args.startTime);
  if (!start) throw new AppError('VALIDATION_ERROR', { fields: ['startTime'] });
  const issues = bookingWindowIssues(now, start, args.durationMin);
  if (issues.length > 0) throw new AppError('VALIDATION_ERROR', { fields: ['startTime', 'durationMin'], issues });
  if (!Number.isInteger(args.attendees) || args.attendees < 1) throw new AppError('VALIDATION_ERROR', { fields: ['attendees'] });
  const slots = expandSlots(start, args.durationMin);
  const rooms = await store.listRooms();
  return Promise.all(
    rooms.map(async (room): Promise<AvailabilityEntry> => {
      if (room.capacity < args.attendees) return { roomId: room.id, available: false, reason: 'CAPACITY' };
      const reserved = new Set(await store.reservedSlots(room.id, slots[0], slots[slots.length - 1]));
      const booked = slots.some((s) => reserved.has(s));
      return booked ? { roomId: room.id, available: false, reason: 'BOOKED' } : { roomId: room.id, available: true, reason: null };
    }),
  );
}

function toBookingView(b: BookingRecord, roomName: string): BookingView {
  return {
    id: b.id,
    bookingReference: b.bookingReference,
    roomId: b.roomId,
    roomName,
    meetingTitle: b.meetingTitle,
    customerName: b.customerName,
    customerEmail: b.customerEmail,
    startTime: b.startTime,
    endTime: b.endTime,
    attendees: b.attendees,
    status: b.status,
    createdAt: b.createdAt,
  };
}

async function roomNames(store: BookingStore): Promise<Map<string, string>> {
  return new Map((await store.listRooms()).map((r) => [r.id, r.name]));
}

export interface BookingDeps {
  store: BookingStore;
  now: () => Date;
  newId: () => string;
  random?: () => number;
}

export async function createBooking(
  deps: BookingDeps,
  owner: string,
  args: CreateBookingArgs,
): Promise<BookingView> {
  const { store } = deps;
  if (typeof args.idempotencyKey !== 'string' || args.idempotencyKey.length < 8 || args.idempotencyKey.length > 128) {
    throw new AppError('VALIDATION_ERROR', { fields: ['idempotencyKey'] });
  }
  const now = deps.now();
  const room = typeof args.roomId === 'string' ? await store.getRoom(args.roomId) : undefined;
  if (!room || room.active !== 'true') throw new AppError('ROOM_NOT_FOUND');

  const parsed = bookingInputSchema(room, now).safeParse({
    roomId: args.roomId,
    startTime: args.startTime,
    durationMin: args.durationMin,
    attendees: args.attendees,
    customerName: args.customerName,
    customerEmail: args.customerEmail,
    meetingTitle: args.meetingTitle,
  });
  if (!parsed.success) {
    throw new AppError('VALIDATION_ERROR', { fields: [...new Set(parsed.error.issues.map((i) => i.path.join('.')))] });
  }
  const input = parsed.data;
  const start = new Date(input.startTime);
  const slots = expandSlots(start, input.durationMin);
  const end = new Date(start.getTime() + input.durationMin * 60_000);
  const idempotencyKey = `${owner}#${args.idempotencyKey}`;
  const timestamp = now.toISOString();

  for (let attempt = 0; attempt < REFERENCE_ATTEMPTS; attempt++) {
    const booking: BookingRecord = {
      id: deps.newId(),
      bookingReference: generateReference(deps.random),
      roomId: room.id,
      meetingTitle: input.meetingTitle,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      ownerIdentity: owner,
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      attendees: input.attendees,
      status: 'CONFIRMED',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const result = await store.reserve({ booking, slots, idempotencyKey });
    if (result.status === 'CREATED') return toBookingView(booking, room.name);
    if (result.status === 'SLOT_TAKEN') throw new AppError('SLOT_TAKEN');
    if (result.status === 'DUPLICATE') {
      const original = await store.getBooking(result.bookingId);
      if (!original) throw new AppError('INTERNAL_ERROR');
      return toBookingView(original, room.name);
    }
  }
  throw new AppError('INTERNAL_ERROR');
}

/** Exactly the bookings whose stored owner equals the caller, newest first. */
export async function getMyBookings(store: BookingStore, owner: string): Promise<BookingView[]> {
  const [bookings, names] = await Promise.all([store.listBookingsByOwner(owner), roomNames(store)]);
  return bookings
    .filter((b) => b.ownerIdentity === owner)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
    .map((b) => toBookingView(b, names.get(b.roomId) ?? b.roomId));
}

/** A booking owned by someone else is indistinguishable from a missing one. */
export async function getBookingConfirmation(store: BookingStore, owner: string, id: string): Promise<BookingView> {
  const booking = typeof id === 'string' && id.length > 0 ? await store.getBooking(id) : undefined;
  if (!booking || booking.ownerIdentity !== owner) throw new AppError('NOT_FOUND');
  const room = await store.getRoom(booking.roomId);
  return toBookingView(booking, room?.name ?? booking.roomId);
}
