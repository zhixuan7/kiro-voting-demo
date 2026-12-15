export const FAVOURITES_KEY = 'bookspace.favourites';

/** Reads favourite room IDs from local storage. Missing, unreadable or corrupt data is treated as no favourites. */
export function loadFavourites(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): string[] {
  try {
    const raw = storage?.getItem(FAVOURITES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((v): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64))];
  } catch {
    return [];
  }
}

export function saveFavourites(ids: readonly string[], storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): void {
  try {
    storage?.setItem(FAVOURITES_KEY, JSON.stringify(ids));
  } catch {
    // Storage can be full or blocked. The favourites then last for this page view only.
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
