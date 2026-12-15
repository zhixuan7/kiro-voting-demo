import type { FeatureId } from '../../shared/features';
import {
  COUNTER_FIELD,
  type CastResult,
  type FinalizedResultRecord,
  type SessionRecord,
  type SessionStatus,
  type VotingStore,
} from '../../amplify/functions/voting/types';
import { evaluateVote } from '../../amplify/functions/voting/rules';

/** In-memory model of the session, vote and result tables with conditional-write and transaction semantics. */
export class MemoryVotingStore implements VotingStore {
  sessions = new Map<string, SessionRecord>();
  votes = new Map<string, FeatureId>();
  results = new Map<string, FinalizedResultRecord>();

  async getSession(id: string) {
    const s = this.sessions.get(id);
    return s ? { ...s } : undefined;
  }
  async createSession(session: SessionRecord) {
    if (this.sessions.has(session.sessionId)) return false;
    this.sessions.set(session.sessionId, { ...session });
    return true;
  }
  async transition(id: string, from: SessionStatus[], patch: Partial<SessionRecord>) {
    const s = this.sessions.get(id);
    if (!s || !from.includes(s.status)) return false;
    const defined = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    this.sessions.set(id, { ...s, ...defined, version: s.version + 1 });
    return true;
  }
  async castVote({ sessionId, voterHash, featureId, nowIso }: { sessionId: string; voterHash: string; featureId: FeatureId; nowIso: string }): Promise<CastResult> {
    const voteKey = `${sessionId}|${voterHash}`;
    if (this.votes.has(voteKey)) return 'DUPLICATE';
    const s = this.sessions.get(sessionId);
    if (!evaluateVote(s, new Date(nowIso).getTime(), featureId).accepted || !s) return 'CONDITION';
    this.votes.set(voteKey, featureId);
    const field = COUNTER_FIELD[featureId];
    this.sessions.set(sessionId, { ...s, totalVotes: s.totalVotes + 1, [field]: s[field] + 1, version: s.version + 1 });
    return 'OK';
  }
  async getVoteChoice(sessionId: string, voterHash: string) {
    return this.votes.get(`${sessionId}|${voterHash}`);
  }
  async latestSession() {
    return (await this.listSessions(1))[0];
  }
  async listSessions(limit: number) {
    return [...this.sessions.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, limit);
  }
  async listExpiredOpen(nowIso: string) {
    return [...this.sessions.values()].filter((s) => s.status === 'OPEN' && s.endTime <= nowIso);
  }
  async putResult(result: FinalizedResultRecord) {
    if (this.results.has(result.sessionId)) return false;
    this.results.set(result.sessionId, structuredClone(result));
    return true;
  }
  async getResult(id: string) {
    const r = this.results.get(id);
    return r ? structuredClone(r) : undefined;
  }
}

export function openSession(overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    sessionId: 'demo-001',
    sessionName: 'Demo',
    status: 'OPEN',
    startTime: '2025-01-01T00:00:00.000Z',
    endTime: '2025-01-01T00:10:00.000Z',
    durationMinutes: 10,
    totalVotes: 0,
    favouriteVotes: 0,
    darkModeVotes: 0,
    shareVotes: 0,
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    version: 0,
    entity: 'SESSION',
    ...overrides,
  };
}
