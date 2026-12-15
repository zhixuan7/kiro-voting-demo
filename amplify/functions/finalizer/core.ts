import { FEATURE_CATALOG } from '../../../shared/features';
import { computeOutcome } from '../../../shared/outcome';
import { SESSION_ID_PATTERN } from '../../../shared/schemas';
import { requireAdmin, type AppSyncIdentity } from '../common/auth';
import { AppError } from '../common/errors';
import { log } from '../common/log';
import { toAggregate, type VotingAggregate } from '../voting/aggregate';
import { countsOf, type FinalizedResultRecord, type SessionRecord, type VotingStore } from '../voting/types';

export interface FinalizerDeps {
  store: VotingStore;
  now: () => Date;
}

function buildResult(session: SessionRecord, finalizedAt: string): FinalizedResultRecord {
  const counts = countsOf(session);
  const outcome = computeOutcome(counts);
  const result: FinalizedResultRecord = {
    sessionId: session.sessionId,
    status: outcome.status,
    totalVotes: outcome.totalVotes,
    results: counts,
    finalizedAt,
    entity: 'RESULT',
  };
  if (outcome.winner) {
    result.winningFeatureId = outcome.winner.featureId;
    result.winningFeatureName = FEATURE_CATALOG[outcome.winner.featureId].title;
    result.winningVotes = outcome.winner.votes;
    result.winningPercentage = outcome.winner.percentage;
  }
  return result;
}

/**
 * Closes the session to votes, reads authoritative counts and writes the Finalized_Result at most once.
 * Repeated calls return the stored result unchanged, even if the session counters change afterwards.
 */
export async function finalizeSession(deps: FinalizerDeps, sessionId: string): Promise<FinalizedResultRecord> {
  const { store } = deps;
  if (typeof sessionId !== 'string' || !SESSION_ID_PATTERN.test(sessionId)) throw new AppError('NOT_FOUND');

  const existing = await store.getResult(sessionId);
  if (existing) {
    await markFinalized(store, sessionId, existing);
    return existing;
  }

  await store.transition(sessionId, ['OPEN'], { status: 'CLOSED', updatedAt: deps.now().toISOString() });
  const session = await store.getSession(sessionId);
  if (!session) throw new AppError('NOT_FOUND');
  if (session.status === 'SCHEDULED') throw new AppError('INVALID_STATE', { status: session.status });

  const candidate = buildResult(session, deps.now().toISOString());
  const written = await store.putResult(candidate);
  const result = written ? candidate : ((await store.getResult(sessionId)) ?? candidate);
  await markFinalized(store, sessionId, result);
  return result;
}

async function markFinalized(store: VotingStore, sessionId: string, result: FinalizedResultRecord): Promise<void> {
  await store.transition(sessionId, ['OPEN', 'CLOSED'], {
    status: 'FINALIZED',
    winningFeatureId: result.winningFeatureId,
    winningFeatureName: result.winningFeatureName,
    winningVotes: result.winningVotes,
    winningPercentage: result.winningPercentage,
    finalizedAt: result.finalizedAt,
    updatedAt: result.finalizedAt,
  });
}

export async function finalizeVoting(
  deps: FinalizerDeps,
  identity: AppSyncIdentity | null | undefined,
  sessionId: string,
): Promise<VotingAggregate> {
  requireAdmin(identity);
  await finalizeSession(deps, sessionId);
  const session = await deps.store.getSession(sessionId);
  if (!session) throw new AppError('NOT_FOUND');
  return toAggregate(session, deps.now());
}

export async function getFinalizedVotingResult(deps: FinalizerDeps, sessionId: string): Promise<FinalizedResultRecord | null> {
  if (typeof sessionId !== 'string' || !SESSION_ID_PATTERN.test(sessionId)) return null;
  return (await deps.store.getResult(sessionId)) ?? null;
}

/** Scheduled sweep: finalizes every OPEN session whose end time has passed. Failures are isolated per session. */
export async function finalizeExpiredSessions(deps: FinalizerDeps): Promise<{ finalized: number; failed: number }> {
  const expired = await deps.store.listExpiredOpen(deps.now().toISOString());
  let finalized = 0;
  let failed = 0;
  for (const session of expired) {
    try {
      await finalizeSession(deps, session.sessionId);
      finalized++;
    } catch {
      failed++;
      log('finalizer.sweep.error', { sessionId: session.sessionId });
    }
  }
  return { finalized, failed };
}
