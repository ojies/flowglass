import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 60_000,
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:3117',
    /** Set CHROMIUM to use a browser already on the machine. */
    launchOptions: { executablePath: process.env.CHROMIUM },
  },
  webServer: process.env.BASE_URL ? undefined : { command: 'pnpm start --port 3117', url: 'http://localhost:3117' },
});
