import { defineConfig } from '@playwright/test'

const port = Number(process.env.PORT ?? 4173)
const screen = (name, width, height, hasTouch = true) => ({ name, use: { viewport: { width, height }, hasTouch } })
/** Only the tests that depend on the size of the screen: the rest would do there what it does on the phone. */
const layout = (...s) => ({ ...screen(...s), grep: /@layout/ })

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '*.e2e.mjs',
  outputDir: process.env.OUTPUT ?? '.deliveries/last',
  fullyParallel: true,
  retries: 0, // a test that passes "sometimes" is a broken test
  timeout: 20_000,
  expect: { timeout: 3_000 },
  reporter: process.env.RESULTS ? [['json', { outputFile: process.env.RESULTS }]] : [['list']],
  use: { baseURL: `http://127.0.0.1:${port}`, browserName: 'chromium', screenshot: 'on', locale: 'it-IT' },
  webServer: { command: 'node scripts/serve.mjs', url: `http://127.0.0.1:${port}/`, env: { PORT: String(port), REF: process.env.REF ?? '', VITE_GOOGLE_CLIENT_ID: 'fake-client', VITE_GOOGLE_API_KEY: 'fake-key', VITE_GOOGLE_APP_ID: '0' }, reuseExistingServer: false, timeout: 60_000 },
  projects: [
    screen('phone', 390, 844),
    layout('flip', 412, 990),
    layout('fold', 780, 860),
    layout('tablet', 820, 1180),
    screen('computer', 1440, 900, false),
  ],
})
