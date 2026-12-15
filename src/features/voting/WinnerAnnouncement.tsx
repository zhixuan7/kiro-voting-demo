import { motion, useReducedMotion } from 'motion/react';
import { FEATURE_CATALOG, FEATURE_IDS, type FeatureCounts, type FeatureId } from '@shared/features';
import { percentages } from '@shared/percentages';
import { cn } from '@/lib/utils';
import { FEATURE_STYLES } from './featureUi';

export type FeatureStage = 'winner' | 'implemented' | 'deployed';

const STAGE_LABEL: Record<FeatureStage, string> = {
  winner: 'Voting Winner',
  implemented: 'Implemented Feature',
  deployed: 'Successfully Deployed Feature',
};

interface Props {
  counts: FeatureCounts;
  winnerId: FeatureId;
  /**
   * The three states are distinct. `deployed` must only be passed once deployment has been verified. The component has
   * no control that starts development or deployment.
   */
  stage?: FeatureStage;
}

export function WinnerAnnouncement({ counts, winnerId, stage = 'winner' }: Props) {
  const reduce = useReducedMotion();
  const pct = percentages(counts);
  const meta = FEATURE_CATALOG[winnerId];
  const style = FEATURE_STYLES[winnerId];
  const ranking = [...FEATURE_IDS].sort((a, b) => counts[b] - counts[a]);

  return (
    <section aria-labelledby="winner-heading" className="relative overflow-hidden rounded-xl border border-line bg-white p-4 text-center shadow-card">
      {!reduce && (
        <div aria-hidden="true" data-testid="celebration" className="pointer-events-none absolute inset-0">
          {[12, 30, 50, 70, 88].map((left, i) => (
            <motion.span
              key={left}
              className={cn('absolute top-0 size-1 rounded-full', i % 2 ? 'bg-brand-500' : 'bg-rose-500')}
              style={{ left: `${left}%` }}
              initial={{ y: -16, opacity: 0.9 }}
              animate={{ y: 260, opacity: 0 }}
              transition={{ duration: 1.8, delay: i * 0.12, ease: 'easeOut' }}
            />
          ))}
        </div>
      )}
      <h2 id="winner-heading" className="text-4xl font-extrabold">
        Voting Complete!
      </h2>
      <p className="mt-0.5 text-lg text-muted">The audience has spoken.</p>
      <motion.div
        initial={reduce ? false : { scale: 0.7 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 14 }}
        className={cn('mx-auto mt-2 flex size-12 items-center justify-center rounded-full', style.soft, style.text)}
      >
        <style.Icon size={48} aria-hidden="true" />
      </motion.div>
      <p className="mt-1.5 inline-block rounded-md bg-brand-100 px-1.5 py-0.5 text-sm font-bold text-brand-700">{STAGE_LABEL[stage]}</p>
      <h3 className="mt-1 text-3xl font-bold">{meta.title}</h3>
      <p className="mt-0.5 text-xl font-semibold tabular">
        {counts[winnerId]} {counts[winnerId] === 1 ? 'vote' : 'votes'} · {pct[winnerId]}% of total votes
      </p>
      <p className="mt-1 font-semibold text-brand-700">Selected for development with Kiro Crew</p>
      <ol aria-label="Final ranking" className="mx-auto mt-3 max-w-[480px] space-y-0.5 text-left">
        {ranking.map((id, i) => (
          <li key={id} className="flex items-center justify-between gap-2 rounded-md bg-surface px-1.5 py-1 text-sm">
            <span className="font-semibold">
              {i + 1}. {FEATURE_CATALOG[id].title}
            </span>
            <span className="tabular">
              {counts[id]} · {pct[id]}%
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
