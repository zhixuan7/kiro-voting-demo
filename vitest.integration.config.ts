import { defineConfig } from 'vitest/config';

// AWS-sandbox integration tests. Excluded from `npm run test`.
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    testTimeout: 60_000,
  },
});
