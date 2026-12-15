// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ROOMS } from '@/features/booking/rooms';
import { FAVOURITES_KEY, loadFavourites, saveFavourites } from '@/features/favourites/storage';
import { HomePage } from '@/pages/HomePage';
import { createMockApi, renderApp } from '../support/mock-api';

const NOW = new Date('2030-06-03T00:00:00Z');
const name = ROOMS[0].name;

beforeEach(() => window.localStorage.clear());

describe('favourites storage', () => {
  it('treats missing or corrupt data as no favourites', () => {
    expect(loadFavourites()).toEqual([]);
    for (const bad of ['{not json', '{"a":1}', '"x"', 'null']) {
      window.localStorage.setItem(FAVOURITES_KEY, bad);
      expect(loadFavourites()).toEqual([]);
    }
  });

  it('keeps only unique string IDs', () => {
    window.localStorage.setItem(FAVOURITES_KEY, JSON.stringify(['a', 'a', 3, null, 'b']));
    expect(loadFavourites()).toEqual(['a', 'b']);
  });

  it('round-trips and survives a blocked storage', () => {
    saveFavourites(['x', 'y']);
    expect(loadFavourites()).toEqual(['x', 'y']);
    expect(() =>
      saveFavourites(['x'], {
        setItem: () => {
          throw new Error('quota');
        },
      }),
    ).not.toThrow();
  });
});

describe('favourite toggle', () => {
  it('toggles, exposes state, and persists across remounts', async () => {
    const { unmount } = renderApp(<HomePage now={NOW} />, createMockApi());
    const add = await screen.findByRole('button', { name: `Add ${name} to favourites` });
    expect(add).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(add);
    const remove = screen.getByRole('button', { name: `Remove ${name} from favourites` });
    expect(remove).toHaveAttribute('aria-pressed', 'true');
    unmount();

    renderApp(<HomePage now={NOW} />, createMockApi());
    expect(await screen.findByRole('button', { name: `Remove ${name} from favourites` })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: `Remove ${name} from favourites` }));
    expect(screen.getByRole('button', { name: `Add ${name} to favourites` })).toHaveAttribute('aria-pressed', 'false');
  });

  it('filters to favourites and shows an empty state', async () => {
    renderApp(<HomePage now={NOW} />, createMockApi());
    await screen.findByRole('heading', { name });
    await userEvent.click(screen.getByRole('button', { name: /Favourites only/ }));
    expect(screen.getByRole('status')).toHaveTextContent(/No favourite rooms yet/);
    expect(screen.queryByRole('heading', { name })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Favourites only/ }));
    await userEvent.click(await screen.findByRole('button', { name: `Add ${name} to favourites` }));
    await userEvent.click(screen.getByRole('button', { name: /Favourites only/ }));
    expect(screen.getAllByRole('button', { name: /^Book / })).toHaveLength(1);
    expect(screen.getByRole('heading', { name })).toBeInTheDocument();
  });
});
