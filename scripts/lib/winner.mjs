import { FEATURES, FEATURE_IDS, isFeatureId } from './catalog.mjs';
import { GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
const round1 = (n) => Math.round(n * 10) / 10;
const isCount = (n) => Number.isInteger(n) && n >= 0;
/**
 * Validates a stored Finalized_Result. Returns `implementationReady: true` only for a consistent, unique winner from the
 * approved catalog. The feature name comes from the catalog and never from stored text.
 */
export function validateResult(record) {
  const fail = (reason, sessionId) => ({ implementationReady: false, reason, ...(typeof sessionId === 'string' ? { sessionId } : {}) });
  if (!record || typeof record !== 'object') return fail('No finalized result found for this session.');
  const sessionId = typeof record.sessionId === 'string' ? record.sessionId : undefined;
  if (record.status !== 'WINNER') {
    const why = { TIE: 'The vote ended in a tie.', NO_VOTES: 'The session received no votes.' }[record.status];
    return fail(why ?? 'The session is not finalized as a winner.', sessionId);
  }
  if (!isFeatureId(record.winningFeatureId)) return fail('The winning feature is not in the approved catalog.', sessionId);
  const counts = record.results;
  if (!counts || typeof counts !== 'object' || !FEATURE_IDS.every((id) => isCount(counts[id]))) {
    return fail('The stored vote counts are missing or invalid.', sessionId);
  }
  const sum = FEATURE_IDS.reduce((s, id) => s + counts[id], 0);
  if (!isCount(record.totalVotes) || record.totalVotes <= 0 || sum !== record.totalVotes) {
    return fail('The stored vote counts are inconsistent with the total.', sessionId);
  }
  const winnerVotes = counts[record.winningFeatureId];
  if (FEATURE_IDS.some((id) => id !== record.winningFeatureId && counts[id] >= winnerVotes)) {
    return fail('The winner does not have strictly more votes than every other candidate.', sessionId);
  }
  if (record.winningVotes !== winnerVotes) return fail('The stored winning vote count does not match the counts.', sessionId);
  if (typeof record.winningPercentage !== 'number' || record.winningPercentage !== round1((winnerVotes / sum) * 100)) {
    return fail('The stored winning percentage does not match the counts.', sessionId);
  }
  return {
    implementationReady: true,
    sessionId: record.sessionId,
    status: 'WINNER',
    totalVotes: record.totalVotes,
    winningFeatureId: record.winningFeatureId,
    winningFeatureName: FEATURES[record.winningFeatureId],
    winningVotes: winnerVotes,
    winningPercentage: record.winningPercentage,
  };
}
/** Strongly consistent read of one result. */
export async function fetchResult(doc, table, sessionId) {
  const { Item } = await doc.send(new GetCommand({ TableName: table, Key: { sessionId }, ConsistentRead: true }));
  return Item;
}
/** Most recently finalized result via the `entity-finalizedAt` index. Index reads are eventually consistent. */
export async function fetchLatestResult(doc, table) {
  const { Items } = await doc.send(
    new QueryCommand({
      TableName: table,
      IndexName: 'entity-finalizedAt',
      KeyConditionExpression: 'entity = :e',
      ExpressionAttributeValues: { ':e': 'RESULT' },
      ScanIndexForward: false,
      Limit: 1,
    }),
  );
  return Items?.[0];
}
