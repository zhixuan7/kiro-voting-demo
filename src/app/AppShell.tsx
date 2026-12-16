import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Logo } from '@/components/Logo';
import { MyBookingsDrawer } from '@/features/booking/MyBookingsDrawer';
import { ThemeToggle } from '@/features/theme/ThemeToggle';
import { cn } from '@/lib/utils';
import { usePresentation } from './presentation';

const tabClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'rounded-md px-2 py-1 text-sm font-semibold transition-colors',
    isActive ? 'bg-brand-100 text-brand-700' : 'text-muted hover:bg-brand-50 hover:text-ink',
  );

export function AppShell() {
  const { active: presenting } = usePresentation();
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  // Navigation is hidden only on /voting while Presentation_Mode is active.
  const hideNav = presenting && location.pathname === '/voting';

  return (
    <div className="min-h-screen">
      {!hideNav && (
        <header className="sticky top-0 z-30 border-b border-line bg-card/95 backdrop-blur">
          <div className="mx-auto grid max-w-page grid-cols-[auto_1fr_auto] items-center gap-2 px-2 py-1 md:px-3">
            <NavLink to="/" aria-label="BookSpace home">
              <Logo />
            </NavLink>
            <nav aria-label="Main" className="order-last col-span-2 flex justify-center gap-1 md:order-none md:col-span-1">
              <NavLink to="/" end className={tabClass}>
                Home
              </NavLink>
              <NavLink to="/voting" className={tabClass}>
                Feature Voting
              </NavLink>
            </nav>
            <div className="flex items-center gap-1">
              <ThemeToggle />
              <MyBookingsDrawer />
            </div>
          </div>
        </header>
      )}
      <AnimatePresence mode="wait">
        <motion.main
          key={location.pathname}
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.18 }}
        >
          <Outlet />
        </motion.main>
      </AnimatePresence>
    </div>
  );
}
