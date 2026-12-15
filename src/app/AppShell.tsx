import { BookMarked } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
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
        <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
          <div className="mx-auto grid max-w-page grid-cols-[auto_1fr_auto] items-center gap-2 px-2 py-1 md:px-3">
            <NavLink to="/" aria-label="BookSpace home">
              <Logo />
            </NavLink>
            <nav aria-label="Main" className="flex justify-center gap-1">
              <NavLink to="/" end className={tabClass}>
                Home
              </NavLink>
              <NavLink to="/voting" className={tabClass}>
                Feature Voting
              </NavLink>
            </nav>
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="secondary">
                  <BookMarked size={16} aria-hidden="true" />
                  <span>My Bookings</span>
                </Button>
              </SheetTrigger>
              <SheetContent>
                <SheetTitle className="text-lg font-bold">My Bookings</SheetTitle>
                <SheetDescription className="mt-1 text-sm text-muted">
                  Bookings made from this browser appear here.
                </SheetDescription>
              </SheetContent>
            </Sheet>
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
