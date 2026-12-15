import { Search } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DURATION_OPTIONS, startTimeOptions, toKualaLumpur, withinOperatingHours } from '@shared/time';

export interface RoomSearch {
  /** YYYY-MM-DD in Asia/Kuala_Lumpur */
  date: string;
  /** HH:mm in Asia/Kuala_Lumpur */
  startTime: string;
  durationMin: number;
  attendees: number;
}

interface FormValues {
  date: string;
  startTime: string;
  durationMin: string;
  attendees: string;
}

const formatTime = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

function defaults(now: Date): FormValues {
  const today = toKualaLumpur(now).date;
  const firstToday = startTimeOptions(today, now).find((o) => !o.disabled);
  if (firstToday) return { date: today, startTime: firstToday.time, durationMin: '60', attendees: '2' };
  const tomorrow = toKualaLumpur(new Date(now.getTime() + 24 * 3_600_000)).date;
  return { date: tomorrow, startTime: '08:00', durationMin: '60', attendees: '2' };
}

/** Search used before the user has pressed Find Rooms. */
export function defaultSearch(now: Date = new Date()): RoomSearch {
  const d = defaults(now);
  return { date: d.date, startTime: d.startTime, durationMin: Number(d.durationMin), attendees: Number(d.attendees) };
}

export function BookingFilters({ onSearch, now = new Date() }: { onSearch: (search: RoomSearch) => void; now?: Date }) {
  const { control, register, handleSubmit, watch } = useForm<FormValues>({ defaultValues: defaults(now) });
  const [date, startTime] = watch(['date', 'startTime']);
  const today = toKualaLumpur(now).date;
  const options = startTimeOptions(date, now);
  const start = options.find((o) => o.time === startTime)?.instant;
  const fits = (duration: number) => (start ? withinOperatingHours(start, duration) : true);
  const hasPastOptions = options.some((o) => o.disabled);
  const hasOutOfHours = DURATION_OPTIONS.some((d) => !fits(d));

  const submit = handleSubmit((v) => {
    const durationMin = Number(v.durationMin);
    const attendees = Math.floor(Number(v.attendees));
    if (!fits(durationMin) || !Number.isFinite(attendees) || attendees < 1) return;
    onSearch({ date: v.date, startTime: v.startTime, durationMin, attendees });
  });

  const field = 'flex flex-col gap-0.5 text-sm font-semibold';

  return (
    <form
      onSubmit={submit}
      aria-label="Find a room"
      className="mx-auto -mt-4 max-w-page rounded-xl border border-line bg-white p-3 shadow-card md:mx-3 lg:mx-auto"
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <label className={field}>
          Booking date
          <Input type="date" min={today} {...register('date', { required: true })} />
        </label>
        <div className={field}>
          <span id="start-label">Start time</span>
          <Controller
            control={control}
            name="startTime"
            render={({ field: f }) => (
              <Select value={f.value} onValueChange={f.onChange}>
                <SelectTrigger aria-labelledby="start-label">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {options.map((o) => (
                    <SelectItem key={o.time} value={o.time} disabled={o.disabled}>
                      {formatTime(o.time)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>
        <div className={field}>
          <span id="duration-label">Duration</span>
          <Controller
            control={control}
            name="durationMin"
            render={({ field: f }) => (
              <Select value={f.value} onValueChange={f.onChange}>
                <SelectTrigger aria-labelledby="duration-label">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DURATION_OPTIONS.map((d) => (
                    <SelectItem key={d} value={String(d)} disabled={!fits(d)}>
                      {d} minutes
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>
        <label className={field}>
          Attendees
          <Input type="number" min={1} max={16} step={1} inputMode="numeric" {...register('attendees', { required: true })} />
        </label>
        <Button type="submit" size="lg">
          <Search size={20} aria-hidden="true" />
          Find Rooms
        </Button>
      </div>
      <ul className="mt-2 space-y-0.5 text-sm text-muted">
        <li>Times are shown in Kuala Lumpur time (UTC+8). Bookings run from 8:00 AM to 8:00 PM.</li>
        {hasPastOptions && <li>Start times that have already passed are disabled.</li>}
        {hasOutOfHours && (
          <li>Durations that would finish after 8:00 PM, the end of operating hours, are disabled for this start time.</li>
        )}
      </ul>
    </form>
  );
}
