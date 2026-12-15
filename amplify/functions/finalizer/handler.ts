import { AppError } from '../common/errors';
import type { AppSyncEvent } from '../common/event';
import { log } from '../common/log';
import { createDynamoVotingStore } from '../voting/dynamo-store';
import { finalizeExpiredSessions, finalizeVoting, getFinalizedVotingResult, type FinalizerDeps } from './core';

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
};

let deps: FinalizerDeps | undefined;
function getDeps(): FinalizerDeps {
  deps ??= {
    store: createDynamoVotingStore({
      session: required('VOTING_SESSION_TABLE'),
      vote: process.env.VOTE_TABLE ?? '',
      result: required('FINALIZED_RESULT_TABLE'),
    }),
    now: () => new Date(),
  };
  return deps;
}

/** Handles AppSync operations and the EventBridge one-minute schedule (events without GraphQL arguments). */
export const handler = async (event: AppSyncEvent | { source?: string }): Promise<unknown> => {
  const d = getDeps();
  if (!('arguments' in event)) {
    const summary = await finalizeExpiredSessions(d);
    log('finalizer.sweep', summary);
    return summary;
  }
  const field = event.fieldName ?? event.info?.fieldName;
  try {
    switch (field) {
      case 'finalizeVoting':
        return await finalizeVoting(d, event.identity, String(event.arguments.sessionId));
      case 'getFinalizedVotingResult':
        return await getFinalizedVotingResult(d, String(event.arguments.sessionId));
      default:
        throw new AppError('UNKNOWN_OPERATION');
    }
  } catch (err) {
    log('finalizer.error', { field, code: err instanceof AppError ? err.code : 'INTERNAL_ERROR' });
    throw err;
  }
};
