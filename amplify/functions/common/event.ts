import type { AppSyncIdentity } from './auth';

export interface AppSyncEvent {
  arguments: Record<string, unknown>;
  identity?: AppSyncIdentity | null;
  fieldName?: string;
  info?: { fieldName: string };
}
