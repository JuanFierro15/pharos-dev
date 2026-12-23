import { defineConfig, devices } from '@playwright/test';

const puerto = process.env.PAQUETE_PUERTO ?? '8453';

export default defineConfig({
  testDir: './tests/paquete',
  testMatch: '**/*.e2e.ts',
  outputDir: './test-results/paquete-e2e',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  timeout: 60_000,
  use: {
    baseURL: `https://localhost:${puerto}`,
    ignoreHTTPSErrors: true,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
