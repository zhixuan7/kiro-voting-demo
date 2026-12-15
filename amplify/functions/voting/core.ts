import type { FeatureId } from '../../../shared/features';
import { isFeatureId } from '../../../shared/features';
import { sessionInputSchema, SESSION_ID_PATTERN } from '../../../shared/schemas';
import { requireAdmin, type AppSyncIdentity } from '../common/auth';
import { AppError } from '../common/errors';
import { toAggregate, type VotingAggregate } from './aggregate';
import { evaluateVote } from './rules';
import type { SessionRecord, VotingStore } from './types';

export interface VotingDeps {
  store: VotingStore;
  now: () => Date;
  /** HMAC-SHA256 of the voter identifier with a server secret, hex encoded. */
  hashVoter: (voterId: string) => string;
  newSessionId: () => string;
}

async function requireSession(store: VotingStore, sessionId: string): Promise<SessionRecord> {
  const session = typeof sessionId === 'string' && SESSION_ID_PATTERN.test(sessionId) ? await store.getSession(sessionId) : undefined;
  if (!session) throw new AppError('NOT_FOUND');
  return session;
}

export async function createVotingSession(
  deps: VotingDeps,
  identity: AppSyncIdentity | null | undefined,
  args: { sessionId?: string | null; sessionName: string; durationMinutes: number },
): Promise<VotingAggregate> {
  requireAdmin(identity);
  const parsed = sessionInputSchema.safeParse({
    sessionId: args.sessionId ?? undefined,
    sessionName: args.sessionName,
    durationMinutes: args.durationMinutes,
  });
  if (!parsed.success) {
    throw new AppError('VALIDATION_ERROR', { fields: [...new Set(parsed.error.issues.map((i) => i.path.join('.')))] });
  }
  const now = deps.now();
  const iso = now.toISOString();
  const { sessionName, durationMinutes } = parsed.data;
  const session: SessionRecord = {
    sessionId: parsed.data.sessionId ?? deps.newSessionId(),
    sessionName,
    status: 'SCHEDULED',
    startTime: iso,
    endTime: new Date(now.getTime() + durationMinutes * 60_000).toISOString(),
    durationMinutes,
    totalVotes: 0,
    favouriteVotes: 0,
    darkModeVotes: 0,
    shareVotes: 0,
    createdAt: iso,
    updatedAt: iso,
    version: 0,
    entity: 'SESSION',
  };
  if (!(await deps.store.createSession(session))) throw new AppError('SESSION_EXISTS');
  return toAggregate(session, now);
}

export async function startVoting(
  deps: VotingDeps,
  identity: AppSyncIdentity | null | undefined,
  sessionId: string,
): Promise<VotingAggregate> {
  requireAdmin(identity);
  const session = await requireSession(deps.store, sessionId);
  const now = deps.now();
  if (session.status !== 'SCHEDULED') {
    if (session.status === 'OPEN') return toAggregate(session, now);
    throw new AppError('INVALID_STATE', { status: session.status });
  }
  const iso = now.toISOString();
  const ok = await deps.store.transition(sessionId, ['SCHEDULED'], {
    status: 'OPEN',
    startTime: iso,
    endTime: new Date(now.getTime() + session.durationMinutes * 60_000).toISOString(),
    updatedAt: iso,
  });
  const fresh = await requireSession(deps.store, sessionId);
  if (!ok && fresh.status === 'SCHEDULED') throw new AppError('INVALID_STATE', { status: fresh.status });
  return toAggregate(fresh, now);
}

export async function closeVoting(
  deps: VotingDeps,
  identity: AppSyncIdentity | null | undefined,
  sessionId: string,
): Promise<VotingAggregate> {
  requireAdmin(identity);
  const session = await requireSession(deps.store, sessionId);
  const now = deps.now();
  if (session.status === 'SCHEDULED') throw new AppError('INVALID_STATE', { status: session.status });
  if (session.status === 'OPEN') {
    await deps.store.transition(sessionId, ['OPEN'], { status: 'CLOSED', updatedAt: now.toISOString() });
  }
  return toAggregate(await requireSession(deps.store, sessionId), now);
}

/** The most recently created session, or null when none exists. */
export async function getActiveVotingSession(deps: VotingDeps): Promise<VotingAggregate | null> {
  const session = await deps.store.latestSession();
  return session ? toAggregate(session, deps.now()) : null;
}

export async function getVotingResults(deps: VotingDeps, sessionId: string): Promise<VotingAggregate> {
  return toAggregate(await requireSession(deps.store, sessionId), deps.now());
}

export async function listVotingSessions(
  deps: VotingDeps,
  identity: AppSyncIdentity | null | undefined,
): Promise<VotingAggregate[]> {
  requireAdmin(identity);
  const now = deps.now();
  return (await deps.store.listSessions(100)).map((s) => toAggregate(s, now));
}

/**
 * Validates against server time, then performs the transactional write. Rejections throw `AppError` with a specific
 * code. A duplicate voter gets `DUPLICATE` with the existing choice. Success returns the updated public aggregate.
 */
export async function submitVote(
  deps: VotingDeps,
  args: { sessionId: string; featureId: string; voterId: string },
): Promise<VotingAggregate> {
  const { store } = deps;
  if (!isFeatureId(args.featureId)) throw new AppError('INVALID_FEATURE');
  if (typeof args.voterId !== 'string' || args.voterId.trim().length < 8 || args.voterId.length > 128) {
    throw new AppError('VALIDATION_ERROR', { fields: ['voterId'] });
  }
  const featureId: FeatureId = args.featureId;
  const sessionId = typeof args.sessionId === 'string' && SESSION_ID_PATTERN.test(args.sessionId) ? args.sessionId : '';
  const session = sessionId ? await store.getSession(sessionId) : undefined;
  const pre = evaluateVote(session, deps.now().getTime(), featureId);
  if (!pre.accepted) throw new AppError(pre.reason);

  const voterHash = deps.hashVoter(args.voterId.trim());
  const nowIso = deps.now().toISOString();
  const result = await store.castVote({ sessionId, voterHash, featureId, nowIso });
  if (result === 'DUPLICATE') {
    const existing = await store.getVoteChoice(sessionId, voterHash);
    throw new AppError('DUPLICATE', { featureId: existing });
  }
  if (result === 'CONDITION') {
    const fresh = await store.getSession(sessionId);
    const post = evaluateVote(fresh, deps.now().getTime(), featureId);
    throw new AppError(post.accepted ? 'CLOSED' : post.reason);
  }
  const updated = await requireSession(store, sessionId);
  return toAggregate(updated, deps.now());
}
