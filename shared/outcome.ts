import { FEATURE_IDS, type FeatureCounts, type FeatureId } from './features';
import { percentages } from './percentages';

export type OutcomeStatus = 'WINNER' | 'TIE' | 'NO_VOTES';

export interface Outcome {
  status: OutcomeStatus;
  totalVotes: number;
  winner?: { featureId: FeatureId; votes: number; percentage: number };
  tied?: FeatureId[];
}

export function computeOutcome(counts: FeatureCounts): Outcome {
  const totalVotes = FEATURE_IDS.reduce((sum, id) => sum + counts[id], 0);
  if (totalVotes === 0) return { status: 'NO_VOTES', totalVotes };
  const max = Math.max(...FEATURE_IDS.map((id) => counts[id]));
  const leaders = FEATURE_IDS.filter((id) => counts[id] === max);
  if (leaders.length > 1) return { status: 'TIE', totalVotes, tied: leaders };
  const featureId = leaders[0];
  return { status: 'WINNER', totalVotes, winner: { featureId, votes: max, percentage: percentages(counts)[featureId] } };
}
