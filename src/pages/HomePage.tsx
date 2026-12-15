import { useState } from 'react';
import { BookingFilters, type RoomSearch } from '@/features/booking/BookingFilters';
import { Hero } from '@/features/booking/Hero';
import type { Availability } from '@/features/booking/RoomCard';
import { RoomGrid } from '@/features/booking/RoomGrid';
import { ROOMS } from '@/features/booking/rooms';
import { VoteBanner } from '@/features/booking/VoteBanner';

export function HomePage() {
  const [availability, setAvailability] = useState<Record<string, Availability>>({});

  // Capacity check only. The availability API is wired in with the booking experience tasks.
  const onSearch = (search: RoomSearch) => {
    setAvailability(
      Object.fromEntries(ROOMS.map((r) => [r.id, r.capacity >= search.attendees ? 'available' : 'unavailable'])),
    );
  };

  return (
    <>
      <Hero />
      <div className="px-2 md:px-3">
        <BookingFilters onSearch={onSearch} />
      </div>
      <section aria-labelledby="rooms-heading" className="mx-auto max-w-page px-2 py-5 md:px-3">
        <h2 id="rooms-heading" className="mb-2 text-2xl font-bold">
          Meeting rooms
        </h2>
        <RoomGrid rooms={ROOMS} availability={availability} onBook={() => {}} />
      </section>
      <VoteBanner />
    </>
  );
}
