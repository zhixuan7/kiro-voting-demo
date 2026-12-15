import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { applyTheme, resolveInitialTheme, storeTheme, type Theme } from './theme';

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(resolveInitialTheme);
  const next: Theme = theme === 'dark' ? 'light' : 'dark';
  // Full literals (not a template) so the shipped bundle contains the exact label.
  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';

  function toggle() {
    applyTheme(next);
    storeTheme(next);
    setTheme(next);
  }

  return (
    <Button variant="ghost" onClick={toggle} aria-label={label} title={label}>
      {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </Button>
  );
}
