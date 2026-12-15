import { createHmac, randomUUID } from 'node:crypto';
import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { AppError } from '../common/errors';
import type { AppSyncEvent } from '../common/event';
import { log } from '../common/log';
import {
  closeVoting,
  createVotingSession,
  getActiveVotingSession,
  getVotingResults,
  listVotingSessions,
  startVoting,
  submitVote,
  type VotingDeps,
} from './core';
import { createDynamoVotingStore } from './dynamo-store';

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
};

let deps: Promise<VotingDeps> | undefined;
function getDeps(): Promise<VotingDeps> {
  deps ??= (async () => {
    const secrets = new SecretsManagerClient({});
    const secret = await secrets.send(new GetSecretValueCommand({ SecretId: required('VOTER_SECRET_ARN') }));
    if (!secret.SecretString) throw new Error('Voter hash secret is empty');
    const key = secret.SecretString;
    return {
      store: createDynamoVotingStore({
        session: required('VOTING_SESSION_TABLE'),
        vote: required('VOTE_TABLE'),
        result: required('FINALIZED_RESULT_TABLE'),
      }),
      now: () => new Date(),
      hashVoter: (voterId: string) => createHmac('sha256', key).update(voterId).digest('hex'),
      newSessionId: () => `session-${randomUUID().slice(0, 8)}`,
    };
  })();
  return deps;
}

export const handler = async (event: AppSyncEvent): Promise<unknown> => {
  const d = await getDeps();
  const field = event.fieldName ?? event.info?.fieldName;
  const args = event.arguments;
  try {
    switch (field) {
      case 'createVotingSession':
        return await createVotingSession(d, event.identity, {
          sessionId: (args.sessionId as string | null | undefined) ?? undefined,
          sessionName: String(args.sessionName),
          durationMinutes: Number(args.durationMinutes),
        });
      case 'startVoting':
        return await startVoting(d, event.identity, String(args.sessionId));
      case 'closeVoting':
        return await closeVoting(d, event.identity, String(args.sessionId));
      case 'getActiveVotingSession':
        return await getActiveVotingSession(d);
      case 'getVotingResults':
      case 'onVotingResultsChanged': // subscription start; later events come from the mutations
        return await getVotingResults(d, String(args.sessionId));
      case 'listVotingSessions':
        return await listVotingSessions(d, event.identity);
      case 'submitVote':
        return await submitVote(d, {
          sessionId: String(args.sessionId),
          featureId: String(args.featureId),
          voterId: String(args.voterId),
        });
      default:
        throw new AppError('UNKNOWN_OPERATION');
    }
  } catch (err) {
    log('voting.error', { field, code: err instanceof AppError ? err.code : 'INTERNAL_ERROR' });
    throw err;
  }
};
