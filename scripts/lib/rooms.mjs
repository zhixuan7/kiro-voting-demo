// Deterministic room data. Ids match src/features/booking/rooms.ts.
const STAMP = '2025-01-01T00:00:00.000Z';
const room = (id, name, location, capacity, amenities, description) => ({
  id, name, description, location, capacity, amenities, active: 'true', createdAt: STAMP, updatedAt: STAMP,
});
export const ROOMS = Object.freeze([
  room('ocean-room', 'Ocean Room', 'Level 12', 6, ['Display screen', 'Whiteboard', 'Video conferencing'], 'A calm room for small team meetings.'),
  room('forest-room', 'Forest Room', 'Level 12', 10, ['Display screen', 'Whiteboard', 'Natural light'], 'A bright room for workshops and planning.'),
  room('sky-lounge', 'Sky Lounge', 'Level 15', 4, ['Lounge seating', 'Display screen', 'Coffee station'], 'An informal lounge for quick discussions.'),
  room('innovation-hub', 'Innovation Hub', 'Level 16', 12, ['Projector', 'Whiteboard wall', 'Video conferencing'], 'A collaborative space for design sessions.'),
  room('horizon-room', 'Horizon Room', 'Level 15', 8, ['Display screen', 'Video conferencing', 'City view'], 'A meeting room with a city view.'),
  room('executive-suite', 'Executive Suite', 'Level 18', 16, ['Projector', 'Video conferencing', 'Catering ready'], 'A large suite for leadership meetings and events.'),
]);
/** Idempotent seed: one PutItem per room with fixed attributes. */
export async function seedRooms(put) {
  for (const item of ROOMS) await put({ ...item, amenities: [...item.amenities] });
  return ROOMS.length;
}
