import { Building2, CheckCircle2, Heart, Users, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FALLBACK_ROOM_IMAGE, type RoomView } from './rooms';

export type Availability = 'unknown' | 'available' | 'unavailable';

interface Props {
  room: RoomView;
  availability: Availability;
  onBook: (room: RoomView) => void;
  isFavourite?: boolean;
  onToggleFavourite?: (room: RoomView) => void;
}

export function RoomCard({ room, availability, onBook, isFavourite = false, onToggleFavourite }: Props) {
  const [src, setSrc] = useState(room.image);
  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="relative">
        <img
          src={src}
          alt={`${room.name} meeting room`}
          loading="lazy"
          onError={() => setSrc(FALLBACK_ROOM_IMAGE)}
          className="h-[200px] w-full object-cover"
        />
        {onToggleFavourite && (
          <button
            type="button"
            aria-pressed={isFavourite}
            aria-label={isFavourite ? `Remove ${room.name} from favourites` : `Add ${room.name} to favourites`}
            onClick={() => onToggleFavourite(room)}
            className="absolute right-1 top-1 inline-flex h-5 w-5 items-center justify-center rounded-md border border-line bg-white text-danger shadow-sm transition-colors hover:bg-danger-bg"
          >
            <Heart size={20} aria-hidden="true" fill={isFavourite ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-2">
        <div className="flex items-start justify-between gap-1">
          <h3 className="text-lg font-bold">{room.name}</h3>
          {availability === 'available' && (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-success-bg px-1 py-0.5 text-sm font-semibold text-success">
              <CheckCircle2 size={16} aria-hidden="true" /> Available
            </span>
          )}
          {availability === 'unavailable' && (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-danger-bg px-1 py-0.5 text-sm font-semibold text-danger">
              <XCircle size={16} aria-hidden="true" /> Unavailable
            </span>
          )}
        </div>
        <p className="flex items-center gap-1 text-sm text-muted">
          <Building2 size={16} aria-hidden="true" /> {room.location}
        </p>
        <p className="flex items-center gap-1 text-sm text-muted">
          <Users size={16} aria-hidden="true" /> Up to {room.capacity} people
        </p>
        <ul className="flex flex-wrap gap-0.5" aria-label={`${room.name} amenities`}>
          {room.amenities.map((a) => (
            <li key={a} className="rounded-md bg-brand-50 px-1 py-0.5 text-sm text-brand-700">
              {a}
            </li>
          ))}
        </ul>
        <Button
          className="mt-auto"
          disabled={availability === 'unavailable'}
          aria-label={`Book ${room.name}`}
          onClick={() => onBook(room)}
        >
          Book Now
        </Button>
      </div>
    </Card>
  );
}
