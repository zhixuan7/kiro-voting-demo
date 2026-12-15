import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { AppError } from '../../amplify/functions/common/errors';
import { submitVote } from '../../amplify/functions/voting/core';
import type { SessionStatus } from '../../amplify/functions/voting/types';
import { FEATURE_IDS } from '../../shared/features';
import { openSession } from '../support/memory-voting-store';
import { makeVotingDeps } from '../support/voting-helpers';

// Feature: bookspace, Property 11: Vote acceptance rule
// Validates: Requirements 12.1, 12.2, 12.3
const BASE = Date.UTC(2025, 0, 1);
const status = fc.constantFrom<SessionStatus>('SCHEDULED', 'OPEN', 'CLOSED', 'FINALIZED');

describe('Property 11: Vote acceptance rule', () => {
  it('accepts iff the session exists, is OPEN, within its window, and the feature is valid', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.boolean(),
        status,
        fc.integer({ min: -600, max: 600 }),
        fc.integer({ min: -600, max: 600 }),
        fc.oneof(fc.constantFrom(...FEATURE_IDS), fc.constantFrom('BOGUS', '', 'favourite')),
        async (exists, st, startOffset, endOffset, feature) => {
          const nowMs = BASE + 1_000_000;
          const deps = makeVotingDeps(() => new Date(nowMs));
          const start = new Date(nowMs + startOffset * 1000);
          const end = new Date(nowMs + endOffset * 1000);
          if (exists) {
            await deps.store.createSession(openSession({ status: st, startTime: start.toISOString(), endTime: end.toISOString() }));
          }
          const expected =
            exists && st === 'OPEN' && start.getTime() <= nowMs && end.getTime() > nowMs && (FEATURE_IDS as readonly string[]).includes(feature);
          const outcome = await submitVote(deps, { sessionId: 'demo-001', featureId: feature, voterId: 'voter-12345678' }).then(
            () => 'accepted',
            (e) => (e instanceof AppError ? 'rejected' : 'error'),
          );
          expect(outcome).toBe(expected ? 'accepted' : 'rejected');
        },
      ),
      { numRuns: 100 },
    );
  });
});
