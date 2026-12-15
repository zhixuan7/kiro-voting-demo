import { randomUUID } from 'node:crypto';
import { ownerIdentity } from '../common/auth';
import { AppError } from '../common/errors';
import type { AppSyncEvent } from '../common/event';
import { log } from '../common/log';
import {
  createBooking,
  getBookingConfirmation,
  getMyBookings,
  getRoomAvailability,
  listRooms,
  type BookingDeps,
  type CreateBookingArgs,
} from './core';
import { createDynamoBookingStore } from './dynamo-store';

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
};

let deps: BookingDeps | undefined;
function getDeps(): BookingDeps {
  deps ??= {
    store: createDynamoBookingStore({
      room: required('ROOM_TABLE'),
      booking: required('BOOKING_TABLE'),
      bookingSlot: required('BOOKING_SLOT_TABLE'),
      idempotency: required('IDEMPOTENCY_TABLE'),
    }),
    now: () => new Date(),
    newId: () => randomUUID(),
  };
  return deps;
}

export const handler = async (event: AppSyncEvent): Promise<unknown> => {
  const { store, now } = getDeps();
  const field = event.fieldName ?? event.info?.fieldName;
  const args = event.arguments;
  try {
    switch (field) {
      case 'listRooms':
        return await listRooms(store);
      case 'getRoomAvailability':
        return await getRoomAvailability(store, now(), {
          date: String(args.date),
          startTime: String(args.startTime),
          durationMin: Number(args.durationMin),
          attendees: Number(args.attendees),
        });
      case 'createBooking':
        return await createBooking(getDeps(), ownerIdentity(event.identity), args as unknown as CreateBookingArgs);
      case 'getMyBookings':
        return await getMyBookings(store, ownerIdentity(event.identity));
      case 'getBookingConfirmation':
        return await getBookingConfirmation(store, ownerIdentity(event.identity), String(args.id));
      default:
        throw new AppError('UNKNOWN_OPERATION');
    }
  } catch (err) {
    log('booking.error', { field, code: err instanceof AppError ? err.code : 'INTERNAL_ERROR' });
    throw err;
  }
};
