import { toKualaLumpur } from '@shared/time';

/** 24-hour HH:mm to a 12-hour clock label. */
export function formatClock(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Date in Asia/Kuala_Lumpur, for example `5 Mar 2030`. */
export function formatDate(instant: string | Date): string {
  const p = toKualaLumpur(typeof instant === 'string' ? new Date(instant) : instant);
  return `${p.day} ${MONTHS[p.month - 1]} ${p.year}`;
}

/** Time in Asia/Kuala_Lumpur, for example `2:30 PM`. */
export function formatTime(instant: string | Date): string {
  return formatClock(toKualaLumpur(typeof instant === 'string' ? new Date(instant) : instant).time);
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function randomId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  const bytes = new Uint8Array(16);
  c.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
