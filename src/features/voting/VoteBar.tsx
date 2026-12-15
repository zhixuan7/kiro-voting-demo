import { motion, useReducedMotion } from 'motion/react';
import { FEATURE_CATALOG, type FeatureId } from '@shared/features';
import { cn } from '@/lib/utils';
import { FEATURE_STYLES } from './featureUi';

interface Props {
  featureId: FeatureId;
  votes: number;
  percentage: number;
  leading?: boolean;
}

export function VoteBar({ featureId, votes, percentage, leading = false }: Props) {
  const meta = FEATURE_CATALOG[featureId];
  const style = FEATURE_STYLES[featureId];
  const reduce = useReducedMotion();
  return (
    <li className={cn('rounded-lg border border-line p-2', leading && 'border-2 border-brand-600')} data-feature={featureId}>
      <div className="flex items-start gap-2">
        <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-lg', style.soft, style.text)}>
          <style.Icon size={28} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <h3 className="text-xl font-bold">{meta.title}</h3>
            <p className="text-xl font-bold tabular">
              <span>{votes}</span> <span className="text-base font-semibold text-muted">{votes === 1 ? 'vote' : 'votes'}</span>
              <span className="ml-1.5">{percentage}%</span>
            </p>
          </div>
          <p className="text-sm text-muted">{meta.description}</p>
          {leading && <p className="mt-0.5 text-sm font-bold text-brand-700">Leading</p>}
        </div>
      </div>
      <div
        role="progressbar"
        aria-label={`${meta.title} share of votes`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-line"
      >
        <motion.div
          className={cn('h-full rounded-full', style.bar)}
          initial={false}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: reduce ? 0 : 0.6, ease: 'easeOut' }}
        />
      </div>
    </li>
  );
}
