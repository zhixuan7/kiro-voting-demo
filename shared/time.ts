/** All booking times are interpreted in Asia/Kuala_Lumpur (UTC+8, no daylight saving). */
export const TIME_ZONE = 'Asia/Kuala_Lumpur';
export const KL_OFFSET_MINUTES = 8 * 60;
export const OPEN_MINUTE = 8 * 60; // 8:00 AM
export const CLOSE_MINUTE = 20 * 60; // 8:00 PM
export const SLOT_MINUTES = 30;
export const DURATION_OPTIONS = [30, 60, 90, 120] as const;

export interface KualaLumpurParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm */
  time: string;
  minuteOfDay: number;
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

export function toKualaLumpur(instant: Date): KualaLumpurParts {
  const shifted = new Date(instant.getTime() + KL_OFFSET_MINUTES * 60_000);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  return {
    year,
    month,
    day,
    hour,
    minute,
    date: `${pad(year, 4)}-${pad(month)}-${pad(day)}`,
    time: `${pad(hour)}:${pad(minute)}`,
    minuteOfDay: hour * 60 + minute,
  };
}

/** Builds the instant for a Kuala Lumpur wall-clock date (YYYY-MM-DD) and time (HH:mm). Returns null when malformed. */
export function fromKualaLumpur(date: string, time: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  const [y, mo, da, h, mi] = [d[1], d[2], d[3], t[1], t[2]].map(Number);
  if (h > 23 || mi > 59) return null;
  const utc = Date.UTC(y, mo - 1, da, h, mi) - KL_OFFSET_MINUTES * 60_000;
  const result = new Date(utc);
  const check = toKualaLumpur(result);
  return check.date === date && check.time === time ? result : null;
}

/** True when the start is strictly before the current instant. */
export function isInPast(now: Date, start: Date): boolean {
  return start.getTime() < now.getTime();
}

export function isOnSlotBoundary(start: Date): boolean {
  const { minute } = toKualaLumpur(start);
  const exact = start.getTime() % 60_000 === 0;
  return exact && minute % SLOT_MINUTES === 0;
}

export function isAllowedDuration(durationMin: number): boolean {
  return (DURATION_OPTIONS as readonly number[]).includes(durationMin);
}

/** True when start and end fall on the same Kuala Lumpur day between 8:00 AM and 8:00 PM. */
export function withinOperatingHours(start: Date, durationMin: number): boolean {
  if (!Number.isFinite(durationMin) || durationMin <= 0) return false;
  const { minuteOfDay } = toKualaLumpur(start);
  return minuteOfDay >= OPEN_MINUTE && minuteOfDay + durationMin <= CLOSE_MINUTE;
}

export type WindowIssue = 'INVALID_START' | 'PAST' | 'NOT_ON_BOUNDARY' | 'INVALID_DURATION' | 'OUTSIDE_HOURS';

/** Returns every reason the window is invalid. An empty list means valid. */
export function bookingWindowIssues(now: Date, start: Date, durationMin: number): WindowIssue[] {
  if (Number.isNaN(start.getTime())) return ['INVALID_START'];
  const issues: WindowIssue[] = [];
  if (isInPast(now, start)) issues.push('PAST');
  if (!isOnSlotBoundary(start)) issues.push('NOT_ON_BOUNDARY');
  if (!isAllowedDuration(durationMin)) issues.push('INVALID_DURATION');
  if (!withinOperatingHours(start, durationMin)) issues.push('OUTSIDE_HOURS');
  return issues;
}

export function isValidBookingWindow(now: Date, start: Date, durationMin: number): boolean {
  return bookingWindowIssues(now, start, durationMin).length === 0;
}

export interface StartTimeOption {
  /** HH:mm in Kuala Lumpur */
  time: string;
  instant: Date;
  disabled: boolean;
}

/** 30-minute start options from 8:00 AM to 7:30 PM. Options earlier than `now` are marked disabled. */
export function startTimeOptions(date: string, now: Date): StartTimeOption[] {
  const options: StartTimeOption[] = [];
  for (let m = OPEN_MINUTE; m < CLOSE_MINUTE; m += SLOT_MINUTES) {
    const time = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
    const instant = fromKualaLumpur(date, time);
    if (!instant) return [];
    options.push({ time, instant, disabled: isInPast(now, instant) });
  }
  return options;
}
