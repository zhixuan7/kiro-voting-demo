import { Skeleton } from '@/components/ui/skeleton';
import { RoomCard, type Availability } from './RoomCard';
import type { RoomView } from './rooms';

interface Props {
  rooms: readonly RoomView[];
  loading?: boolean;
  availability?: Record<string, Availability>;
  onBook: (room: RoomView) => void;
  isFavourite?: (roomId: string) => boolean;
  onToggleFavourite?: (room: RoomView) => void;
}

const gridClass = 'grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3';

export function RoomGrid({ rooms, loading = false, availability = {}, onBook, isFavourite, onToggleFavourite }: Props) {
  if (loading) {
    return (
      <div className={gridClass} aria-busy="true" aria-label="Loading rooms">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-[420px] rounded-lg" />
        ))}
      </div>
    );
  }
  return (
    <div className={gridClass}>
      {rooms.map((room) => (
        <RoomCard
          key={room.id}
          room={room}
          availability={availability[room.id] ?? 'unknown'}
          onBook={onBook}
          isFavourite={isFavourite?.(room.id) ?? false}
          onToggleFavourite={onToggleFavourite}
        />
      ))}
    </div>
  );
}
