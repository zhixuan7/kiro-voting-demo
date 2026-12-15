import { useCallback, useState } from 'react';
import { loadFavourites, saveFavourites } from './storage';

export function useFavourites() {
  const [ids, setIds] = useState<string[]>(() => loadFavourites());

  const toggle = useCallback((roomId: string) => {
    setIds((current) => {
      const next = current.includes(roomId) ? current.filter((id) => id !== roomId) : [...current, roomId];
      saveFavourites(next);
      return next;
    });
  }, []);

  const isFavourite = useCallback((roomId: string) => ids.includes(roomId), [ids]);
  return { isFavourite, toggle, count: ids.length };
}
