import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { isAdmin, type AppSyncIdentity } from '../../amplify/functions/common/auth';
import { createVotingSession, startVoting, closeVoting } from '../../amplify/functions/voting/core';
import { finalizeVoting } from '../../amplify/functions/finalizer/core';
import { openSession } from '../support/memory-voting-store';
import { makeVotingDeps } from '../support/voting-helpers';

// Feature: bookspace, Property 16: Administrative authorization
// Validates: Requirements 14.3, 14.4
const groupName = fc.constantFrom('Admin', 'admin', 'Users', 'Administrators', 'Admin ');
const identityArb: fc.Arbitrary<AppSyncIdentity | null | undefined> = fc.oneof(
  fc.constant(null),
  fc.constant(undefined),
  fc.record({ cognitoIdentityId: fc.string({ minLength: 1 }), cognitoIdentityAuthType: fc.constantFrom('authenticated', 'unauthenticated') }),
  fc.record({
    sub: fc.option(fc.string({ minLength: 1 }), { nil: undefined }),
    claims: fc.record({ 'cognito:groups': fc.option(fc.array(groupName, { maxLength: 3 }), { nil: undefined }) }),
  }),
  fc.record({ sub: fc.string({ minLength: 1 }), groups: fc.array(groupName, { maxLength: 3 }) }),
);

function expected(identity: AppSyncIdentity | null | undefined): boolean {
  if (!identity?.sub) return false;
  const claim = identity.claims?.['cognito:groups'];
  const groups = [...(Array.isArray(claim) ? claim : []), ...(identity.groups ?? [])];
  return groups.includes('Admin');
}

describe('Property 16: Administrative authorization', () => {
  it('permits iff the caller is authenticated and in the Admin group', async () => {
    await fc.assert(
      fc.asyncProperty(identityArb, async (identity) => {
        expect(isAdmin(identity)).toBe(expected(identity));
        const deps = makeVotingDeps();
        await deps.store.createSession(openSession({ sessionId: 'a1', status: 'SCHEDULED' }));
        const ops = [
          () => createVotingSession(deps, identity, { sessionName: 'x', durationMinutes: 5 }),
          () => startVoting(deps, identity, 'a1'),
          () => closeVoting(deps, identity, 'a1'),
          () => finalizeVoting(deps, identity, 'a1'),
        ];
        for (const op of ops) {
          const unauthorized = await op().then(
            () => false,
            (e: Error) => e.message.includes('UNAUTHORIZED'),
          );
          expect(unauthorized).toBe(!expected(identity));
        }
      }),
      { numRuns: 100 },
    );
  });
});
