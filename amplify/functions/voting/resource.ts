import { defineFunction } from '@aws-amplify/backend';

export const voting = defineFunction({
  name: 'bookspace-voting',
  entry: './handler.ts',
  timeoutSeconds: 15,
  memoryMB: 256,
  runtime: 22,
  resourceGroupName: 'data',
});
