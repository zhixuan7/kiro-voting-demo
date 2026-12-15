import { DynamoDBClient, TransactionCanceledException, ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand, TransactWriteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { FeatureId } from '../../../shared/features';
import {
  COUNTER_FIELD,
  type CastResult,
  type FinalizedResultRecord,
  type SessionRecord,
  type SessionStatus,
  type VotingStore,
} from './types';

export interface VotingTables {
  session: string;
  vote: string;
  result: string;
}

export function createDynamoVotingStore(tables: VotingTables, client?: DynamoDBDocumentClient): VotingStore {
  const db = client ?? DynamoDBDocumentClient.from(new DynamoDBClient({}), { marshallOptions: { removeUndefinedValues: true } });

  return {
    async getSession(sessionId) {
      const out = await db.send(new GetCommand({ TableName: tables.session, Key: { sessionId }, ConsistentRead: true }));
      return out.Item as SessionRecord | undefined;
    },

    async createSession(session) {
      try {
        await db.send(
          new PutCommand({ TableName: tables.session, Item: session, ConditionExpression: 'attribute_not_exists(sessionId)' }),
        );
        return true;
      } catch (err) {
        if (err instanceof ConditionalCheckFailedException) return false;
        throw err;
      }
    },

    async transition(sessionId, from: SessionStatus[], patch: Partial<SessionRecord>) {
      const names: Record<string, string> = { '#status': 'status' };
      const values: Record<string, unknown> = {};
      const sets: string[] = [];
      Object.entries(patch).forEach(([k, v], i) => {
        if (v === undefined) return;
        names[`#f${i}`] = k;
        values[`:v${i}`] = v;
        sets.push(`#f${i} = :v${i}`);
      });
      const inList = from.map((s, i) => {
        values[`:s${i}`] = s;
        return `:s${i}`;
      });
      try {
        await db.send(
          new UpdateCommand({
            TableName: tables.session,
            Key: { sessionId },
            UpdateExpression: `SET ${sets.join(', ')} ADD version :one`,
            ConditionExpression: `#status IN (${inList.join(', ')})`,
            ExpressionAttributeNames: names,
            ExpressionAttributeValues: { ...values, ':one': 1 },
          }),
        );
        return true;
      } catch (err) {
        if (err instanceof ConditionalCheckFailedException) return false;
        throw err;
      }
    },

    async castVote({ sessionId, voterHash, featureId, nowIso }): Promise<CastResult> {
      const counter = COUNTER_FIELD[featureId];
      try {
        await db.send(
          new TransactWriteCommand({
            TransactItems: [
              {
                Put: {
                  TableName: tables.vote,
                  Item: { sessionId, voterIdentifierHash: voterHash, featureId, createdAt: nowIso },
                  ConditionExpression: 'attribute_not_exists(sessionId)',
                },
              },
              {
                Update: {
                  TableName: tables.session,
                  Key: { sessionId },
                  UpdateExpression: 'ADD totalVotes :one, #counter :one, version :one',
                  ConditionExpression: '#status = :open AND startTime <= :now AND endTime > :now',
                  ExpressionAttributeNames: { '#counter': counter, '#status': 'status' },
                  ExpressionAttributeValues: { ':one': 1, ':open': 'OPEN', ':now': nowIso },
                },
              },
            ],
          }),
        );
        return 'OK';
      } catch (err) {
        if (!(err instanceof TransactionCanceledException)) throw err;
        const reasons = err.CancellationReasons ?? [];
        if (reasons[0]?.Code === 'ConditionalCheckFailed') return 'DUPLICATE';
        if (reasons[1]?.Code === 'ConditionalCheckFailed') return 'CONDITION';
        throw err;
      }
    },

    async getVoteChoice(sessionId, voterHash) {
      const out = await db.send(
        new GetCommand({ TableName: tables.vote, Key: { sessionId, voterIdentifierHash: voterHash }, ConsistentRead: true }),
      );
      return out.Item?.featureId as FeatureId | undefined;
    },

    async latestSession() {
      return (await this.listSessions(1))[0];
    },

    async listSessions(limit) {
      const out = await db.send(
        new QueryCommand({
          TableName: tables.session,
          IndexName: 'all-createdAt',
          KeyConditionExpression: 'entity = :e',
          ExpressionAttributeValues: { ':e': 'SESSION' },
          ScanIndexForward: false,
          Limit: limit,
        }),
      );
      return (out.Items ?? []) as SessionRecord[];
    },

    async listExpiredOpen(nowIso) {
      const out = await db.send(
        new QueryCommand({
          TableName: tables.session,
          IndexName: 'status-endTime',
          KeyConditionExpression: '#status = :open AND endTime <= :now',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: { ':open': 'OPEN', ':now': nowIso },
        }),
      );
      return (out.Items ?? []) as SessionRecord[];
    },

    async putResult(result: FinalizedResultRecord) {
      try {
        await db.send(
          new PutCommand({ TableName: tables.result, Item: result, ConditionExpression: 'attribute_not_exists(sessionId)' }),
        );
        return true;
      } catch (err) {
        if (err instanceof ConditionalCheckFailedException) return false;
        throw err;
      }
    },

    async getResult(sessionId) {
      const out = await db.send(new GetCommand({ TableName: tables.result, Key: { sessionId }, ConsistentRead: true }));
      return out.Item as FinalizedResultRecord | undefined;
    },
  };
}
