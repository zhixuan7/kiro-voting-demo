import { BookMarked } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { useApi } from '@/lib/api-context';
import { formatDate, formatTime } from '@/lib/format';
import type { BookingDto } from '@/lib/types';

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; bookings: BookingDto[] };

export function MyBookingsDrawer() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="secondary">
          <BookMarked size={16} aria-hidden="true" />
          <span>My Bookings</span>
        </Button>
      </SheetTrigger>
      <SheetContent>
        <SheetTitle className="text-lg font-bold">My Bookings</SheetTitle>
        <SheetDescription className="mt-1 text-sm text-muted">Bookings made from this browser appear here.</SheetDescription>
        {open && <BookingList onNavigate={() => setOpen(false)} />}
      </SheetContent>
    </Sheet>
  );
}

function BookingList({ onNavigate }: { onNavigate: () => void }) {
  const api = useApi();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ kind: 'loading' });
    api
      .getMyBookings()
      .then((bookings) => !cancelled && setState({ kind: 'ready', bookings }))
      .catch(() => !cancelled && setState({ kind: 'error' }));
    return () => {
      cancelled = true;
    };
  }, [api, attempt]);

  if (state.kind === 'loading') return <Skeleton className="mt-2 h-10" aria-label="Loading bookings" />;
  if (state.kind === 'error') {
    return (
      <div role="alert" className="mt-2">
        <p className="text-sm font-semibold text-danger">We could not load your bookings.</p>
        <Button className="mt-1" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </Button>
      </div>
    );
  }
  if (state.bookings.length === 0) {
    return (
      <p className="mt-3 rounded-lg border border-dashed border-line p-2 text-center text-muted">
        You have no bookings yet. Book a room and it will appear here.
      </p>
    );
  }
  return (
    <ul className="mt-2 space-y-1" aria-label="Your bookings">
      {state.bookings.map((b) => (
        <li key={b.id}>
          <Link
            to={`/booking/${b.id}`}
            onClick={onNavigate}
            className="block rounded-lg border border-line p-1.5 hover:bg-brand-50"
          >
            <span className="block font-bold">{b.roomName}</span>
            <span className="block text-sm text-muted">{b.meetingTitle}</span>
            <span className="block text-sm">
              {formatDate(b.startTime)}, {formatTime(b.startTime)} to {formatTime(b.endTime)}
            </span>
            <span className="block text-sm font-semibold tabular">{b.bookingReference}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
