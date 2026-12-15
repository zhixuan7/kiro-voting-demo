import { computeOutcome } from '../../../shared/outcome';
import { countsOf, type SessionRecord } from './types';

/** Public aggregate. Never contains voter identifiers or hashes. */
export interface VotingAggregate {
  sessionId: string;
  sessionName: string;
  status: string;
  startTime: string;
  endTime: string;
  serverNow: string;
  totalVotes: number;
  counts: { FAVOURITE: number; DARK_MODE: number; SHARE: number };
  outcome?: string;
  winningFeatureId?: string;
}

export function toAggregate(session: SessionRecord, now: Date): VotingAggregate {
  const counts = countsOf(session);
  const finalized = session.status === 'FINALIZED';
  return {
    sessionId: session.sessionId,
    sessionName: session.sessionName,
    status: session.status,
    startTime: session.startTime,
    endTime: session.endTime,
    serverNow: now.toISOString(),
    totalVotes: session.totalVotes,
    counts,
    outcome: finalized ? computeOutcome(counts).status : undefined,
    winningFeatureId: finalized ? session.winningFeatureId : undefined,
  };
}
