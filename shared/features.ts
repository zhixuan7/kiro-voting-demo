/** Approved feature catalog: voting metadata only. No candidate functionality is implemented here. */
export const FEATURE_IDS = ['FAVOURITE', 'DARK_MODE', 'SHARE'] as const;
export type FeatureId = (typeof FEATURE_IDS)[number];

export interface FeatureMeta {
  id: FeatureId;
  title: string;
  description: string;
  /** Lucide icon name, resolved by the voting UI. */
  icon: 'Heart' | 'Moon' | 'Share2';
  colour: 'rose' | 'violet' | 'blue';
}

export const FEATURE_CATALOG: Readonly<Record<FeatureId, FeatureMeta>> = {
  FAVOURITE: {
    id: 'FAVOURITE',
    title: 'Add Favourite Button',
    description: 'Save the rooms you book most often for quick access.',
    icon: 'Heart',
    colour: 'rose',
  },
  DARK_MODE: {
    id: 'DARK_MODE',
    title: 'Add Dark Mode',
    description: 'Switch BookSpace to a darker theme that is easier on the eyes.',
    icon: 'Moon',
    colour: 'violet',
  },
  SHARE: {
    id: 'SHARE',
    title: 'Add Share Button',
    description: 'Share a room or booking with colleagues in one tap.',
    icon: 'Share2',
    colour: 'blue',
  },
};

export function isFeatureId(value: unknown): value is FeatureId {
  return typeof value === 'string' && (FEATURE_IDS as readonly string[]).includes(value);
}

export type FeatureCounts = Record<FeatureId, number>;
