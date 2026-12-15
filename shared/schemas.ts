import { z } from 'zod';
import { FEATURE_IDS } from './features';
import { bookingWindowIssues, type WindowIssue } from './time';

export const NAME_MAX = 100;
export const TITLE_MAX = 120;
export const EMAIL_MAX = 254;
export const SESSION_NAME_MAX = 80;
export const SESSION_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
export const MIN_DURATION_MINUTES = 1;
export const MAX_DURATION_MINUTES = 60;

const EMAIL_PATTERN = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export function isValidEmail(value: string): boolean {
  return value.length <= EMAIL_MAX && EMAIL_PATTERN.test(value);
}

export interface RoomLimits {
  capacity: number;
}

const WINDOW_MESSAGES: Record<WindowIssue, string> = {
  INVALID_START: 'Start time is not valid.',
  PAST: 'Start time cannot be in the past.',
  NOT_ON_BOUNDARY: 'Start time must be on a 30-minute boundary.',
  INVALID_DURATION: 'Duration must be 30, 60, 90 or 120 minutes.',
  OUTSIDE_HOURS: 'Bookings must fall between 8:00 AM and 8:00 PM.',
};

/**
 * Booking input validated against a room and the current time. Shared by the frontend form and the Booking Lambda.
 * `startTime` is an ISO 8601 instant.
 */
export function bookingInputSchema(room: RoomLimits, now: Date) {
  return z
    .object({
      roomId: z.string().trim().min(1),
      startTime: z.string().refine((v) => !Number.isNaN(new Date(v).getTime()), 'Start time is not valid.'),
      durationMin: z.number().int(),
      attendees: z
        .number({ invalid_type_error: 'Enter the number of attendees.' })
        .int('Attendees must be a whole number.')
        .min(1, 'At least 1 attendee is required.')
        .max(room.capacity, `This room holds at most ${room.capacity} people.`),
      customerName: z.string().trim().min(1, 'Full name is required.').max(NAME_MAX),
      customerEmail: z
        .string()
        .trim()
        .refine(isValidEmail, 'Enter a valid email address.'),
      meetingTitle: z.string().trim().min(1, 'Meeting title is required.').max(TITLE_MAX),
    })
    .superRefine((value, ctx) => {
      const start = new Date(value.startTime);
      if (Number.isNaN(start.getTime())) return;
      for (const issue of bookingWindowIssues(now, start, value.durationMin)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [issue === 'INVALID_DURATION' ? 'durationMin' : 'startTime'],
          message: WINDOW_MESSAGES[issue],
        });
      }
    });
}
export type BookingInput = z.infer<ReturnType<typeof bookingInputSchema>>;

export const voteInputSchema = z.object({
  sessionId: z.string().regex(SESSION_ID_PATTERN, 'Invalid session ID.'),
  featureId: z.enum(FEATURE_IDS),
  voterId: z.string().trim().min(8).max(128),
});
export type VoteInput = z.infer<typeof voteInputSchema>;

export const durationMinutesSchema = z
  .number()
  .int('Duration must be a whole number of minutes.')
  .min(MIN_DURATION_MINUTES, 'Duration must be at least 1 minute.')
  .max(MAX_DURATION_MINUTES, 'Duration cannot exceed 60 minutes.');

export const sessionInputSchema = z.object({
  sessionId: z.string().regex(SESSION_ID_PATTERN, 'Invalid session ID.').optional(),
  sessionName: z.string().trim().min(1, 'Session name is required.').max(SESSION_NAME_MAX),
  durationMinutes: durationMinutesSchema,
});
export type SessionInput = z.infer<typeof sessionInputSchema>;
