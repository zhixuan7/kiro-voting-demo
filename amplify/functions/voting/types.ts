import type { FeatureCounts, FeatureId } from '../../../shared/features';

export type SessionStatus = 'SCHEDULED' | 'OPEN' | 'CLOSED' | 'FINALIZED';

export interface SessionRecord {
  sessionId: string;
  sessionName: string;
  status: SessionStatus;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  totalVotes: number;
  favouriteVotes: number;
  darkModeVotes: number;
  shareVotes: number;
  winningFeatureId?: FeatureId;
  winningFeatureName?: string;
  winningVotes?: number;
  winningPercentage?: number;
  finalizedAt?: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  /** Constant partition for the `all-createdAt` index. */
  entity: 'SESSION';
}

export interface FinalizedResultRecord {
  sessionId: string;
  status: 'WINNER' | 'TIE' | 'NO_VOTES';
  totalVotes: number;
  results: FeatureCounts;
  winningFeatureId?: FeatureId;
  winningFeatureName?: string;
  winningVotes?: number;
  winningPercentage?: number;
  finalizedAt: string;
  entity: 'RESULT';
}

export const COUNTER_FIELD: Record<FeatureId, 'favouriteVotes' | 'darkModeVotes' | 'shareVotes'> = {
  FAVOURITE: 'favouriteVotes',
  DARK_MODE: 'darkModeVotes',
  SHARE: 'shareVotes',
};

export function countsOf(s: SessionRecord): FeatureCounts {
  return { FAVOURITE: s.favouriteVotes, DARK_MODE: s.darkModeVotes, SHARE: s.shareVotes };
}

export type CastResult = 'OK' | 'DUPLICATE' | 'CONDITION';

/**
 * Persistence port for sessions, votes and finalized results.
 * `castVote` is one atomic transaction: create the Vote (must not exist), increment counters, and verify the session is
 * OPEN within its time window. Either everything applies or nothing does.
 */
export interface VotingStore {
  getSession(sessionId: string): Promise<SessionRecord | undefined>;
  /** Creates the session. Returns false when the id already exists. */
  createSession(session: SessionRecord): Promise<boolean>;
  /** Conditional update. Returns false when the current status is not in `from`. */
  transition(sessionId: string, from: SessionStatus[], patch: Partial<SessionRecord>): Promise<boolean>;
  castVote(args: { sessionId: string; voterHash: string; featureId: FeatureId; nowIso: string }): Promise<CastResult>;
  getVoteChoice(sessionId: string, voterHash: string): Promise<FeatureId | undefined>;
  latestSession(): Promise<SessionRecord | undefined>;
  listSessions(limit: number): Promise<SessionRecord[]>;
  /** OPEN sessions whose end time is at or before `nowIso`, via the status-endTime index. */
  listExpiredOpen(nowIso: string): Promise<SessionRecord[]>;
  /** Conditional write. Returns false when a result already exists for the session. */
  putResult(result: FinalizedResultRecord): Promise<boolean>;
  getResult(sessionId: string): Promise<FinalizedResultRecord | undefined>;
}
