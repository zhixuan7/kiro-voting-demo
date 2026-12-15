import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

interface PresentationState {
  active: boolean;
  setActive: (active: boolean) => void;
}

const PresentationContext = createContext<PresentationState>({ active: false, setActive: () => {} });

export function PresentationProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);
  const value = useMemo(() => ({ active, setActive }), [active]);
  return <PresentationContext.Provider value={value}>{children}</PresentationContext.Provider>;
}

export function usePresentation() {
  return useContext(PresentationContext);
}
