import type { VotingDeps } from '../../amplify/functions/voting/core';
import { MemoryVotingStore } from './memory-voting-store';

export const T0 = new Date('2025-01-01T00:05:00.000Z');

export function makeVotingDeps(now: () => Date = () => T0, store = new MemoryVotingStore()): VotingDeps & { store: MemoryVotingStore } {
  return {
    store,
    now,
    hashVoter: (id) => `hash:${id}`,
    newSessionId: () => 'session-test',
  };
}
