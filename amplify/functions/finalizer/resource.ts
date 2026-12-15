import { defineFunction } from '@aws-amplify/backend';

/** Finalizes on demand (AppSync) and every minute (EventBridge schedule) for expired sessions. */
export const finalizer = defineFunction({
  name: 'bookspace-finalizer',
  entry: './handler.ts',
  timeoutSeconds: 30,
  memoryMB: 256,
  runtime: 22,
  schedule: 'every 1m',
  resourceGroupName: 'data',
});
