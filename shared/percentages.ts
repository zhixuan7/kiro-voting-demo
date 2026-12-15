import { FEATURE_IDS, type FeatureCounts, type FeatureId } from './features';

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Percentage of total votes per candidate, rounded to one decimal place. All zero when there are no votes. */
export function percentages(counts: FeatureCounts): Record<FeatureId, number> {
  const total = FEATURE_IDS.reduce((sum, id) => sum + counts[id], 0);
  const result = {} as Record<FeatureId, number>;
  for (const id of FEATURE_IDS) {
    result[id] = total > 0 ? round1((counts[id] / total) * 100) : 0;
  }
  return result;
}
