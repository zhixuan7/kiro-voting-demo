import { isFeatureId } from '../../../shared/features';
import type { SessionRecord } from './types';

export type RejectReason = 'NOT_FOUND' | 'INVALID_FEATURE' | 'NOT_STARTED' | 'EXPIRED' | 'CLOSED';

/**
 * Vote acceptance rule: the session exists, is OPEN, started at or before server time, ends after server time,
 * and the feature is one of the approved candidates.
 */
export function evaluateVote(
  session: SessionRecord | undefined,
  nowMs: number,
  featureId: unknown,
): { accepted: true } | { accepted: false; reason: RejectReason } {
  if (!session) return { accepted: false, reason: 'NOT_FOUND' };
  if (!isFeatureId(featureId)) return { accepted: false, reason: 'INVALID_FEATURE' };
  if (session.status === 'CLOSED' || session.status === 'FINALIZED') return { accepted: false, reason: 'CLOSED' };
  if (session.status !== 'OPEN') return { accepted: false, reason: 'NOT_STARTED' };
  if (new Date(session.startTime).getTime() > nowMs) return { accepted: false, reason: 'NOT_STARTED' };
  if (new Date(session.endTime).getTime() <= nowMs) return { accepted: false, reason: 'EXPIRED' };
  return { accepted: true };
}
