import oceanRoom from '@/assets/rooms/ocean-room.jpg';
import forestRoom from '@/assets/rooms/forest-room.jpg';
import skyLounge from '@/assets/rooms/sky-lounge.jpg';
import innovationHub from '@/assets/rooms/innovation-hub.jpg';
import horizonRoom from '@/assets/rooms/horizon-room.jpg';
import executiveSuite from '@/assets/rooms/executive-suite.jpg';
import fallbackRoom from '@/assets/rooms/fallback-room.jpg';

export interface RoomView {
  id: string;
  name: string;
  location: string;
  capacity: number;
  amenities: string[];
  image: string;
}

export const FALLBACK_ROOM_IMAGE = fallbackRoom;

/** Display metadata for the six rooms. Ids match the deterministic ids written by the seed script. */
export const ROOMS: readonly RoomView[] = [
  { id: 'ocean-room', name: 'Ocean Room', location: 'Level 12', capacity: 6, amenities: ['Display screen', 'Whiteboard', 'Video conferencing'], image: oceanRoom },
  { id: 'forest-room', name: 'Forest Room', location: 'Level 12', capacity: 10, amenities: ['Display screen', 'Whiteboard', 'Natural light'], image: forestRoom },
  { id: 'sky-lounge', name: 'Sky Lounge', location: 'Level 15', capacity: 4, amenities: ['Lounge seating', 'Display screen', 'Coffee station'], image: skyLounge },
  { id: 'innovation-hub', name: 'Innovation Hub', location: 'Level 16', capacity: 12, amenities: ['Projector', 'Whiteboard wall', 'Video conferencing'], image: innovationHub },
  { id: 'horizon-room', name: 'Horizon Room', location: 'Level 15', capacity: 8, amenities: ['Display screen', 'Video conferencing', 'City view'], image: horizonRoom },
  { id: 'executive-suite', name: 'Executive Suite', location: 'Level 18', capacity: 16, amenities: ['Projector', 'Video conferencing', 'Catering ready'], image: executiveSuite },
];
