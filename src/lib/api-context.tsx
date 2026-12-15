import { createContext, useContext, type ReactNode } from 'react';
import { amplifyApi } from './api';
import type { Api } from './types';

const ApiContext = createContext<Api>(amplifyApi);

export function ApiProvider({ api, children }: { api: Api; children: ReactNode }) {
  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>;
}

export function useApi(): Api {
  return useContext(ApiContext);
}
