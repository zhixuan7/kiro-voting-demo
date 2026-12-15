// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeToggle } from '@/features/theme/ThemeToggle';
import { parseTheme, resolveInitialTheme, THEME_STORAGE_KEY } from '@/features/theme/theme';

function mockSystem(dark: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({ matches: dark }) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.classList.remove('dark');
  mockSystem(false);
});
afterEach(cleanup);

describe('theme', () => {
  it('ignores corrupt stored values', () => {
    expect(parseTheme('purple')).toBeNull();
    window.localStorage.setItem(THEME_STORAGE_KEY, 'purple');
    expect(resolveInitialTheme()).toBe('light');
  });

  it('follows the system preference on the first visit', () => {
    mockSystem(true);
    expect(resolveInitialTheme()).toBe('dark');
  });

  it('prefers a stored choice over the system preference', () => {
    mockSystem(true);
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    expect(resolveInitialTheme()).toBe('light');
  });
});

describe('ThemeToggle', () => {
  it('switches theme, updates its accessible name and persists the choice', () => {
    render(<ThemeToggle />);
    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(document.documentElement).toHaveClass('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(document.documentElement).not.toHaveClass('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('starts in dark mode when the system prefers it', () => {
    mockSystem(true);
    render(<ThemeToggle />);
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument();
  });
});
