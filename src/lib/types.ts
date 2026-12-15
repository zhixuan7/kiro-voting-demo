import type { FeatureCounts } from '@shared/features';

export interface RoomDto {
  id: string;
  name: string;
  description?: string | null;
  location: string;
  capacity: number;
  amenities: string[];
  imageUrl?: string | null;
}

export interface AvailabilityDto {
  roomId: string;
  available: boolean;
  reason?: string | null;
}

export interface BookingDto {
  id: string;
  bookingReference: string;
  roomId: string;
  roomName: string;
  meetingTitle: string;
  customerName: string;
  customerEmail: string;
  startTime: string;
  endTime: string;
  attendees: number;
  status: string;
  createdAt: string;
}

export interface CreateBookingRequest {
  roomId: string;
  startTime: string;
  durationMin: number;
  attendees: number;
  customerName: string;
  customerEmail: string;
  meetingTitle: string;
  idempotencyKey: string;
}

export type SessionStatus = 'SCHEDULED' | 'OPEN' | 'CLOSED' | 'FINALIZED';

/** Public aggregate. Never contains voter identifiers. */
export interface AggregateDto {
  sessionId: string;
  sessionName: string;
  status: SessionStatus;
  startTime: string;
  endTime: string;
  serverNow: string;
  totalVotes: number;
  counts: FeatureCounts;
  outcome?: string | null;
  winningFeatureId?: string | null;
}

export interface CreateSessionRequest {
  sessionId?: string;
  sessionName: string;
  durationMinutes: number;
}

export type SubscriptionStatus = 'connected' | 'disconnected';

/** Everything the UI needs from the backend. Components receive it through `useApi()` so tests can substitute it. */
export interface Api {
  listRooms(): Promise<RoomDto[]>;
  getRoomAvailability(args: { date: string; startTime: string; durationMin: number; attendees: number }): Promise<AvailabilityDto[]>;
  createBooking(args: CreateBookingRequest): Promise<BookingDto>;
  getMyBookings(): Promise<BookingDto[]>;
  getBookingConfirmation(id: string): Promise<BookingDto>;
  getActiveVotingSession(): Promise<AggregateDto | null>;
  getVotingResults(sessionId: string): Promise<AggregateDto>;
  submitVote(args: { sessionId: string; featureId: string; voterId: string }): Promise<AggregateDto>;
  /** Returns an unsubscribe function. `onStatus` reports the connection state. */
  subscribeResults(
    sessionId: string,
    onData: (aggregate: AggregateDto) => void,
    onStatus: (status: SubscriptionStatus) => void,
  ): () => void;
  admin: {
    createVotingSession(args: CreateSessionRequest): Promise<AggregateDto>;
    startVoting(sessionId: string): Promise<AggregateDto>;
    closeVoting(sessionId: string): Promise<AggregateDto>;
    finalizeVoting(sessionId: string): Promise<AggregateDto>;
    listVotingSessions(): Promise<AggregateDto[]>;
  };
}
