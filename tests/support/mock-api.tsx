import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PresentationProvider } from '@/app/presentation';
import { ToastProvider, ToastViewport } from '@/components/ui/toast';
import { ApiProvider } from '@/lib/api-context';
import type { AggregateDto, Api, BookingDto, RoomDto } from '@/lib/types';
import { ROOMS } from '@/features/booking/rooms';

export const ROOM_DTOS: RoomDto[] = ROOMS.map((r) => ({
  id: r.id,
  name: r.name,
  location: r.location,
  capacity: r.capacity,
  amenities: r.amenities,
}));

export function aggregate(over: Partial<AggregateDto> = {}): AggregateDto {
  const now = new Date();
  return {
    sessionId: 'demo-001',
    sessionName: 'Demo vote',
    status: 'OPEN',
    startTime: new Date(now.getTime() - 30_000).toISOString(),
    endTime: new Date(now.getTime() + 120_000).toISOString(),
    serverNow: now.toISOString(),
    totalVotes: 0,
    counts: { FAVOURITE: 0, DARK_MODE: 0, SHARE: 0 },
    ...over,
  };
}

export function booking(over: Partial<BookingDto> = {}): BookingDto {
  return {
    id: 'b-1',
    bookingReference: 'BS-ABCD2345',
    roomId: 'ocean-room',
    roomName: 'Ocean Room',
    meetingTitle: 'Planning',
    customerName: 'Ada Lovelace',
    customerEmail: 'ada@example.com',
    startTime: '2030-06-03T00:00:00.000Z',
    endTime: '2030-06-03T01:00:00.000Z',
    attendees: 2,
    status: 'CONFIRMED',
    createdAt: '2030-01-01T00:00:00.000Z',
    ...over,
  };
}

/** Api double. Every method is a vitest mock with a harmless default; tests override what they care about. */
export function createMockApi(over: Partial<Omit<Api, 'admin'>> & { admin?: Partial<Api['admin']> } = {}): Api {
  const { admin, ...rest } = over;
  return {
    listRooms: vi.fn(async () => ROOM_DTOS),
    getRoomAvailability: vi.fn(async () => ROOM_DTOS.map((r) => ({ roomId: r.id, available: true }))),
    createBooking: vi.fn(async () => booking()),
    getMyBookings: vi.fn(async () => []),
    getBookingConfirmation: vi.fn(async () => booking()),
    getActiveVotingSession: vi.fn(async () => null),
    getVotingResults: vi.fn(async () => aggregate()),
    submitVote: vi.fn(async () => aggregate()),
    subscribeResults: vi.fn(() => () => {}),
    ...rest,
    admin: {
      createVotingSession: vi.fn(async () => aggregate({ status: 'SCHEDULED' })),
      startVoting: vi.fn(async () => aggregate()),
      closeVoting: vi.fn(async () => aggregate({ status: 'CLOSED' })),
      finalizeVoting: vi.fn(async () => aggregate({ status: 'FINALIZED' })),
      listVotingSessions: vi.fn(async () => []),
      ...admin,
    },
  };
}

export function renderApp(ui: ReactElement, api: Api, route = '/') {
  return render(
    <ApiProvider api={api}>
      <PresentationProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
          <ToastViewport />
        </ToastProvider>
      </PresentationProvider>
    </ApiProvider>,
  );
}
