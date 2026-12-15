import { defineConfig } from '@playwright/test';
// Runs against a preview build with a mock API injected (mode "e2e"). No AWS access is needed.
export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: 'http://localhost:4173' },
  webServer: {
    command: 'npx vite build --mode e2e --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --port 4173',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
  },
});
