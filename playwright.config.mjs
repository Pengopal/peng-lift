import { defineConfig } from '@playwright/test'

// Cloudflare's own local server, so addresses, 404s and headers behave as they do in production.
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.mjs',
  fullyParallel: true,
  use: { channel: 'chrome', baseURL: 'http://localhost:8798' },
  webServer: {
    command: 'npx wrangler dev --port 8798 --show-interactive-dev-session=false',
    url: 'http://localhost:8798',
    timeout: 30_000,
  },
})
