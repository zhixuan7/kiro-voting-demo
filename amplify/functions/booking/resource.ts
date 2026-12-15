import { defineFunction } from '@aws-amplify/backend';

export const booking = defineFunction({
  name: 'bookspace-booking',
  entry: './handler.ts',
  timeoutSeconds: 15,
  memoryMB: 256,
  runtime: 22,
  resourceGroupName: 'data',
});
