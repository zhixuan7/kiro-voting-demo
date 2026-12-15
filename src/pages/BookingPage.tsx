import { CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { useApi } from '@/lib/api-context';
import { toApiError } from '@/lib/errors';
import { formatDate, formatTime } from '@/lib/format';
import type { BookingDto } from '@/lib/types';

type State = { kind: 'loading' } | { kind: 'not-found' } | { kind: 'error' } | { kind: 'ready'; booking: BookingDto };

export function BookingPage() {
  const { id = '' } = useParams();
  const api = useApi();
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setState({ kind: 'loading' });
    api
      .getBookingConfirmation(id)
      .then((booking) => !cancelled && setState({ kind: 'ready', booking }))
      .catch((e) => !cancelled && setState({ kind: toApiError(e).code === 'NOT_FOUND' ? 'not-found' : 'error' }));
    return () => {
      cancelled = true;
    };
  }, [api, id]);

  const shell = 'mx-auto max-w-[640px] px-2 py-5 md:px-3';
  if (state.kind === 'loading') {
    return (
      <section className={shell} aria-busy="true">
        <Skeleton className="h-[240px]" />
      </section>
    );
  }
  if (state.kind === 'not-found' || state.kind === 'error') {
    return (
      <section className={`${shell} text-center`}>
        <h1 className="text-3xl font-bold">{state.kind === 'not-found' ? 'Booking not found' : 'Something went wrong'}</h1>
        <p className="mt-1 text-muted">
          {state.kind === 'not-found'
            ? 'We could not find a booking with that link in this browser.'
            : 'We could not load this booking. Please try again.'}
        </p>
        <Link to="/" className="mt-3 inline-block rounded-md bg-brand-600 px-3 py-1.5 font-semibold text-white hover:bg-brand-strong">
          Back to Home
        </Link>
      </section>
    );
  }
  const b = state.booking;
  const rows: [string, string][] = [
    ['Room', b.roomName],
    ['Meeting', b.meetingTitle],
    ['Date', formatDate(b.startTime)],
    ['Time', `${formatTime(b.startTime)} to ${formatTime(b.endTime)} (Kuala Lumpur)`],
    ['Attendees', String(b.attendees)],
    ['Booked by', b.customerName],
    ['Email', b.customerEmail],
  ];
  return (
    <section className={shell}>
      <div className="rounded-xl border border-line bg-card p-3 shadow-card">
        <CheckCircle2 size={40} className="text-success" aria-hidden="true" />
        <h1 className="mt-1 text-3xl font-bold">Booking confirmed</h1>
        <p className="mt-2 text-sm text-muted">Booking reference</p>
        <p className="text-2xl font-extrabold tracking-wide tabular">{b.bookingReference}</p>
        <dl className="mt-2 space-y-0.5">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-2 border-b border-line py-0.5 text-sm">
              <dt className="text-muted">{label}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <Link to="/" className="mt-3 inline-block font-semibold text-brand-700 underline">
        Back to Home
      </Link>
    </section>
  );
}
