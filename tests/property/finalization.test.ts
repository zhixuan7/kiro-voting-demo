import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { finalizeExpiredSessions, finalizeSession } from '../../amplify/functions/finalizer/core';
import { openSession } from '../support/memory-voting-store';
import { makeVotingDeps } from '../support/voting-helpers';

// Feature: bookspace, Property 15: Finalization is idempotent and immutable
// Validates: Requirements 13.5, 13.6, 13.7
const counts = fc.tuple(fc.nat(50), fc.nat(50), fc.nat(50));

describe('Property 15: Finalization is idempotent and immutable', () => {
  it('returns an identical result each time, ignores later changes and leaves other sessions alone', async () => {
    await fc.assert(
      fc.asyncProperty(counts, counts, counts, fc.integer({ min: 2, max: 5 }), async ([f, d, s], [f2, d2, s2], [of, od, os], times) => {
        const deps = makeVotingDeps();
        const mk = (id: string, a: number, b: number, c: number) =>
          openSession({ sessionId: id, favouriteVotes: a, darkModeVotes: b, shareVotes: c, totalVotes: a + b + c });
        await deps.store.createSession(mk('s1', f, d, s));
        await deps.store.createSession(mk('other', of, od, os));
        const other = await finalizeSession(deps, 'other');

        const first = await finalizeSession(deps, 's1');
        // Counters change after the first finalization.
        const live = deps.store.sessions.get('s1')!;
        deps.store.sessions.set('s1', { ...live, favouriteVotes: f2, darkModeVotes: d2, shareVotes: s2, totalVotes: f2 + d2 + s2 });
        for (let i = 0; i < times; i++) expect(await finalizeSession(deps, 's1')).toEqual(first);
        expect(await deps.store.getResult('s1')).toEqual(first);
        expect(await deps.store.getResult('other')).toEqual(other);
        expect(deps.store.sessions.get('s1')!.status).toBe('FINALIZED');
        expect(first.results).toEqual({ FAVOURITE: f, DARK_MODE: d, SHARE: s });
      }),
      { numRuns: 100 },
    );
  });

  it('the scheduled sweep finalizes expired OPEN sessions only', async () => {
    const deps = makeVotingDeps(() => new Date('2025-01-01T01:00:00.000Z'));
    await deps.store.createSession(openSession({ sessionId: 'expired', endTime: '2025-01-01T00:30:00.000Z' }));
    await deps.store.createSession(openSession({ sessionId: 'live', endTime: '2025-01-01T02:00:00.000Z' }));
    expect(await finalizeExpiredSessions(deps)).toEqual({ finalized: 1, failed: 0 });
    expect(deps.store.sessions.get('expired')!.status).toBe('FINALIZED');
    expect(deps.store.sessions.get('live')!.status).toBe('OPEN');
  });
});
