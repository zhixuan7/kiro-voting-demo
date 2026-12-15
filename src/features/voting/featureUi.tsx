import { Heart, Moon, Share2, type LucideIcon } from 'lucide-react';
import { computeOutcome, type Outcome } from '@shared/outcome';
import type { FeatureId } from '@shared/features';
import type { AggregateDto } from '@/lib/types';

interface FeatureStyle {
  Icon: LucideIcon;
  /** Tailwind classes are written out in full so the compiler can see them. */
  bar: string;
  soft: string;
  text: string;
}

export const FEATURE_STYLES: Record<FeatureId, FeatureStyle> = {
  FAVOURITE: { Icon: Heart, bar: 'bg-rose-600', soft: 'bg-rose-50 dark:bg-rose-950', text: 'text-rose-700 dark:text-rose-300' },
  DARK_MODE: { Icon: Moon, bar: 'bg-violet-600', soft: 'bg-violet-50 dark:bg-violet-950', text: 'text-violet-700 dark:text-violet-300' },
  SHARE: { Icon: Share2, bar: 'bg-blue-600', soft: 'bg-blue-50 dark:bg-blue-950', text: 'text-blue-700 dark:text-blue-300' },
};

export type DisplayState = 'waiting' | 'scheduled' | 'open' | 'closed' | 'winner' | 'tie' | 'no-votes';

export function displayState(a: AggregateDto | null): DisplayState {
  if (!a) return 'waiting';
  if (a.status === 'SCHEDULED') return 'scheduled';
  if (a.status === 'OPEN') return 'open';
  if (a.status === 'CLOSED') return 'closed';
  const outcome = computeOutcome(a.counts);
  return outcome.status === 'WINNER' ? 'winner' : outcome.status === 'TIE' ? 'tie' : 'no-votes';
}

export function outcomeOf(a: AggregateDto): Outcome {
  return computeOutcome(a.counts);
}
