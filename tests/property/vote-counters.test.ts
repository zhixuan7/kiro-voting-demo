import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { submitVote } from '../../amplify/functions/voting/core';
import { FEATURE_IDS } from '../../shared/features';
import { openSession } from '../support/memory-voting-store';
import { makeVotingDeps } from '../support/voting-helpers';

// Feature: bookspace, Property 13: Counter consistency
// Validates: Requirements 12.5
describe('Property 13: Counter consistency', () => {
  it('total equals the counter sum, the stored vote count and the accepted submissions after every step', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(fc.integer({ min: 0, max: 8 }), fc.constantFrom(...FEATURE_IDS, 'BOGUS')), { maxLength: 40 }),
        async (submissions) => {
          const deps = makeVotingDeps();
          await deps.store.createSession(openSession());
          let accepted = 0;
          for (const [voter, feature] of submissions) {
            const ok = await submitVote(deps, { sessionId: 'demo-001', featureId: feature, voterId: `voter-${voter}-padding` }).then(() => true, () => false);
            if (ok) accepted++;
            const s = deps.store.sessions.get('demo-001')!;
            expect(s.totalVotes).toBe(s.favouriteVotes + s.darkModeVotes + s.shareVotes);
            expect(s.totalVotes).toBe(deps.store.votes.size);
            expect(s.totalVotes).toBe(accepted);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
