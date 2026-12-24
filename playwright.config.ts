import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 120000,
  use: {
    baseURL: 'http://127.0.0.1:4459',
    viewport: { width: 390, height: 844 },
    timezoneId: 'America/Indiana/Indianapolis',
  },
  webServer: {
    command: 'node server/index.ts',
    env: { PORT: '4459' },
    url: 'http://127.0.0.1:4459/health',
  },
})
