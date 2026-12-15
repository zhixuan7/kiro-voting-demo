import { SLOT_MINUTES } from './time';

/** Expands a booking into ISO 30-minute slot starts (UTC ISO strings). Throws on unaligned input. */
export function expandSlots(start: Date | string, durationMin: number): string[] {
  const startMs = (start instanceof Date ? start : new Date(start)).getTime();
  if (Number.isNaN(startMs)) throw new RangeError('Invalid start time');
  if (!Number.isInteger(durationMin) || durationMin <= 0 || durationMin % SLOT_MINUTES !== 0) {
    throw new RangeError('Duration must be a positive multiple of 30 minutes');
  }
  const count = durationMin / SLOT_MINUTES;
  return Array.from({ length: count }, (_, i) => new Date(startMs + i * SLOT_MINUTES * 60_000).toISOString());
}
