// Approved feature catalog for the Crew scripts. Mirrors shared/features.ts (a unit test keeps them in sync).
export const FEATURES = Object.freeze({
  FAVOURITE: 'Add Favourite Button',
  DARK_MODE: 'Add Dark Mode',
  SHARE: 'Add Share Button',
});
export const FEATURE_IDS = Object.freeze(Object.keys(FEATURES));
export const isFeatureId = (value) => typeof value === 'string' && Object.hasOwn(FEATURES, value);
export const DEFAULT_REGION = 'ap-southeast-1';
