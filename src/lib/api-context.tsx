import { createContext, useContext, type ReactNode } from 'react';
import { amplifyApi } from './api';
import type { Api } from './types';

// End-to-end test builds (`vite build --mode e2e`) may inject a mock API. The branch is removed from production builds.
const injected = import.meta.env.MODE === 'e2e' ? (window as unknown as { __BOOKSPACE_E2E_API__?: Api }).__BOOKSPACE_E2E_API__ : undefined;
const ApiContext = createContext<Api>(injected ?? amplifyApi);

export function ApiProvider({ api, children }: { api: Api; children: ReactNode }) {
  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>;
}

export function useApi(): Api {
  return useContext(ApiContext);
}
