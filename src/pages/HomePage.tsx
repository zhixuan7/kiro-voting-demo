import { Heart } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useFavourites } from '@/features/favourites/useFavourites';
import { BookingFilters, defaultSearch, type RoomSearch } from '@/features/booking/BookingFilters';
import { BookingModal } from '@/features/booking/BookingModal';
import { Hero } from '@/features/booking/Hero';
import type { Availability } from '@/features/booking/RoomCard';
import { RoomGrid } from '@/features/booking/RoomGrid';
import { ROOMS, type RoomView } from '@/features/booking/rooms';
import { VoteBanner } from '@/features/booking/VoteBanner';
import { useApi } from '@/lib/api-context';

export function HomePage({ now }: { now?: Date } = {}) {
  const api = useApi();
  const [rooms, setRooms] = useState<readonly RoomView[]>(ROOMS);
  const [loading, setLoading] = useState(true);
  const [availability, setAvailability] = useState<Record<string, Availability>>({});
  const [searchError, setSearchError] = useState(false);
  const initial = useMemo(() => defaultSearch(now), [now]);
  const [search, setSearch] = useState<RoomSearch>(initial);
  const [selected, setSelected] = useState<RoomView | null>(null);
  const { isFavourite, toggle, count: favouriteCount } = useFavourites();
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const visibleRooms = favouritesOnly ? rooms.filter((r) => isFavourite(r.id)) : rooms;

  // Room data comes from the backend. Images and ordering come from the bundled catalogue; if the request fails the
  // bundled catalogue is shown so the page stays usable.
  useEffect(() => {
    let cancelled = false;
    api
      .listRooms()
      .then((list) => {
        if (cancelled || list.length === 0) return;
        const known = new Map(ROOMS.map((r) => [r.id, r]));
        setRooms(
          list.map((r) => ({
            id: r.id,
            name: r.name,
            location: r.location,
            capacity: r.capacity,
            amenities: r.amenities,
            image: known.get(r.id)?.image ?? r.imageUrl ?? ROOMS[0].image,
          })),
        );
      })
      .catch(() => {})
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [api]);

  const onSearch = async (next: RoomSearch) => {
    setSearch(next);
    setSearchError(false);
    try {
      const entries = await api.getRoomAvailability({
        date: next.date,
        startTime: next.startTime,
        durationMin: next.durationMin,
        attendees: next.attendees,
      });
      setAvailability(Object.fromEntries(entries.map((e) => [e.roomId, e.available ? 'available' : 'unavailable'])));
    } catch {
      // Fall back to the capacity check only. The booking service re-validates on submit.
      setSearchError(true);
      setAvailability(Object.fromEntries(rooms.map((r) => [r.id, r.capacity >= next.attendees ? 'available' : 'unavailable'])));
    }
  };

  return (
    <>
      <Hero />
      <div className="px-2 md:px-3">
        <BookingFilters onSearch={onSearch} now={now} />
      </div>
      <section aria-labelledby="rooms-heading" className="mx-auto max-w-page px-2 py-5 md:px-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 id="rooms-heading" className="text-2xl font-bold">
            Meeting rooms
          </h2>
          <Button
            variant={favouritesOnly ? 'primary' : 'secondary'}
            aria-pressed={favouritesOnly}
            onClick={() => setFavouritesOnly((v) => !v)}
          >
            <Heart size={16} aria-hidden="true" fill={favouritesOnly ? 'currentColor' : 'none'} /> Favourites only
          </Button>
        </div>
        {searchError && (
          <p role="status" className="mb-2 text-sm text-muted">
            Live availability is unavailable right now. Capacity is shown and the booking is checked when you confirm.
          </p>
        )}
        {favouritesOnly && !loading && visibleRooms.length === 0 ? (
          <p role="status" className="rounded-lg border border-line bg-white p-3 text-muted">
            {favouriteCount === 0
              ? 'No favourite rooms yet. Select the heart on a room card to add it, then use Favourites only to see it here.'
              : 'None of your favourite rooms are available in this list.'}
          </p>
        ) : (
          <RoomGrid
            rooms={visibleRooms}
            loading={loading}
            availability={availability}
            onBook={setSelected}
            isFavourite={isFavourite}
            onToggleFavourite={(room) => toggle(room.id)}
          />
        )}
      </section>
      <VoteBanner />
      <BookingModal room={selected} search={search} onClose={() => setSelected(null)} />
    </>
  );
}
