import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { AppError } from '../../amplify/functions/common/errors';
import { submitVote } from '../../amplify/functions/voting/core';
import { FEATURE_IDS, type FeatureId } from '../../shared/features';
import { openSession } from '../support/memory-voting-store';
import { makeVotingDeps } from '../support/voting-helpers';

// Feature: bookspace, Property 12: One vote per voter
// Validates: Requirements 12.4
describe('Property 12: One vote per voter', () => {
  it('first choice stands and later submissions are rejected with the existing choice', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(fc.integer({ min: 0, max: 5 }), fc.constantFrom(...FEATURE_IDS)), { minLength: 1, maxLength: 30 }),
        async (submissions) => {
          const deps = makeVotingDeps();
          await deps.store.createSession(openSession());
          const first = new Map<number, FeatureId>();
          for (const [voter, feature] of submissions) {
            const result = await submitVote(deps, { sessionId: 'demo-001', featureId: feature, voterId: `voter-${voter}-padding` }).then(
              () => ({ ok: true as const }),
              (e: unknown) => ({ ok: false as const, error: e as AppError }),
            );
            if (!first.has(voter)) {
              expect(result.ok).toBe(true);
              first.set(voter, feature);
            } else {
              expect(result.ok).toBe(false);
              if (!result.ok) {
                expect(result.error.code).toBe('DUPLICATE');
                expect(result.error.details.featureId).toBe(first.get(voter));
              }
            }
          }
          for (const [voter, feature] of first) {
            expect(await deps.store.getVoteChoice('demo-001', `hash:voter-${voter}-padding`)).toBe(feature);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
