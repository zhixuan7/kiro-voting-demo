import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2 } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { formatDate, formatTime, randomId } from '@/lib/format';
import { useApi } from '@/lib/api-context';
import { ApiError, toApiError } from '@/lib/errors';
import type { BookingDto } from '@/lib/types';
import { bookingInputSchema, EMAIL_MAX, NAME_MAX, TITLE_MAX } from '@shared/schemas';
import { fromKualaLumpur } from '@shared/time';
import type { RoomSearch } from './BookingFilters';
import { FALLBACK_ROOM_IMAGE, type RoomView } from './rooms';

interface FormValues {
  attendees: number;
  customerName: string;
  customerEmail: string;
  meetingTitle: string;
}

interface Props {
  room: RoomView | null;
  search: RoomSearch;
  onClose: () => void;
}

export function bookingErrorMessage(error: ApiError): string {
  switch (error.code) {
    case 'SLOT_TAKEN':
      return 'This room is already booked for part of that time. Choose another time or room.';
    case 'VALIDATION_ERROR':
      return 'Some booking details are not valid. Check the form and try again.';
    case 'ROOM_NOT_FOUND':
      return 'This room is no longer available.';
    default:
      return 'We could not complete your booking. Check your connection and try again.';
  }
}

export function BookingModal({ room, search, onClose }: Props) {
  return (
    <Dialog open={room !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {room && <BookingForm key={room.id} room={room} search={search} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function BookingForm({ room, search, onClose }: { room: RoomView; search: RoomSearch; onClose: () => void }) {
  const api = useApi();
  // One idempotency key per time the modal is opened. Retrying after a failure reuses it, so no second booking is created.
  const idempotencyKey = useRef(randomId()).current;
  const start = useMemo(() => fromKualaLumpur(search.date, search.startTime), [search.date, search.startTime]);
  const end = start ? new Date(start.getTime() + search.durationMin * 60_000) : null;
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [booked, setBooked] = useState<BookingDto | null>(null);

  const resolver: Resolver<FormValues> = (values, context, options) => {
    const schema = bookingInputSchema({ capacity: room.capacity }, new Date());
    const full = {
      ...values,
      roomId: room.id,
      startTime: start?.toISOString() ?? '',
      durationMin: search.durationMin,
    };
    return zodResolver(schema)(full, context, options as never) as ReturnType<Resolver<FormValues>>;
  };

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver,
    defaultValues: { attendees: search.attendees, customerName: '', customerEmail: '', meetingTitle: '' },
  });

  const windowError =
    (errors as Record<string, { message?: string } | undefined>).startTime?.message ??
    (errors as Record<string, { message?: string } | undefined>).durationMin?.message;

  const submit = handleSubmit(async (values) => {
    if (!start) return;
    setPending(true);
    setFormError(null);
    try {
      const result = await api.createBooking({
        roomId: room.id,
        startTime: start.toISOString(),
        durationMin: search.durationMin,
        attendees: values.attendees,
        customerName: values.customerName.trim(),
        customerEmail: values.customerEmail.trim(),
        meetingTitle: values.meetingTitle.trim(),
        idempotencyKey,
      });
      setBooked(result);
    } catch (e) {
      // Entered values stay in the form because it is never reset.
      setFormError(bookingErrorMessage(toApiError(e)));
    } finally {
      setPending(false);
    }
  });

  if (booked) {
    return (
      <div role="status" className="text-center">
        <CheckCircle2 size={48} className="mx-auto text-success" aria-hidden="true" />
        <DialogTitle className="mt-1 text-2xl font-bold">Booking confirmed</DialogTitle>
        <DialogDescription className="mt-0.5 text-muted">Your room is reserved.</DialogDescription>
        <p className="mt-2 text-sm text-muted">Booking reference</p>
        <p className="text-2xl font-extrabold tracking-wide tabular">{booked.bookingReference}</p>
        <dl className="mt-2 space-y-0.5 text-left text-sm">
          <Row label="Room" value={booked.roomName} />
          <Row label="Date" value={formatDate(booked.startTime)} />
          <Row label="Time" value={`${formatTime(booked.startTime)} to ${formatTime(booked.endTime)}`} />
          <Row label="Attendees" value={String(booked.attendees)} />
        </dl>
        <div className="mt-3 flex justify-center gap-1">
          <Button variant="secondary" asChild>
            <Link to={`/booking/${booked.id}`} onClick={onClose}>
              View confirmation
            </Link>
          </Button>
          <DialogClose asChild>
            <Button>Close</Button>
          </DialogClose>
        </div>
      </div>
    );
  }

  const field = 'flex flex-col gap-0.5 text-sm font-semibold';
  const err = (msg?: string) =>
    msg ? (
      <span role="alert" className="text-sm font-normal text-danger">
        {msg}
      </span>
    ) : null;

  return (
    <form onSubmit={submit} noValidate aria-label="Book a room">
      <img
        src={room.image}
        alt={`${room.name} meeting room`}
        onError={(e) => (e.currentTarget.src = FALLBACK_ROOM_IMAGE)}
        className="mb-2 h-[160px] w-full rounded-lg object-cover"
      />
      <DialogTitle className="text-2xl font-bold">Book {room.name}</DialogTitle>
      <DialogDescription className="text-sm text-muted">
        Capacity: up to {room.capacity} people. Times are in Kuala Lumpur time.
      </DialogDescription>
      <dl className="mt-2 grid grid-cols-3 gap-1 text-sm">
        <div>
          <dt className="text-muted">Date</dt>
          <dd className="font-semibold">{start ? formatDate(start) : search.date}</dd>
        </div>
        <div>
          <dt className="text-muted">Start time</dt>
          <dd className="font-semibold">{start ? formatTime(start) : search.startTime}</dd>
        </div>
        <div>
          <dt className="text-muted">End time</dt>
          <dd className="font-semibold">{end ? formatTime(end) : ''}</dd>
        </div>
      </dl>
      <div className="mt-2 grid gap-1.5">
        <label className={field}>
          Attendees
          <Input type="number" min={1} max={room.capacity} step={1} inputMode="numeric" {...register('attendees', { valueAsNumber: true })} />
          {err(errors.attendees?.message)}
        </label>
        <label className={field}>
          Full name
          <Input type="text" autoComplete="name" maxLength={NAME_MAX} {...register('customerName')} />
          {err(errors.customerName?.message)}
        </label>
        <label className={field}>
          Email address
          <Input type="email" autoComplete="email" maxLength={EMAIL_MAX} {...register('customerEmail')} />
          {err(errors.customerEmail?.message)}
        </label>
        <label className={field}>
          Meeting title
          <Input type="text" maxLength={TITLE_MAX} {...register('meetingTitle')} />
          {err(errors.meetingTitle?.message)}
        </label>
      </div>
      {err(windowError)}
      {formError && (
        <p role="alert" className="mt-1.5 rounded-md bg-danger-bg p-1 text-sm font-semibold text-danger">
          {formError}
        </p>
      )}
      <div className="mt-3 flex justify-end gap-1">
        <DialogClose asChild>
          <Button type="button" variant="secondary">
            Cancel
          </Button>
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? 'Booking…' : 'Confirm Booking'}
        </Button>
      </div>
    </form>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2 border-b border-line py-0.5">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
