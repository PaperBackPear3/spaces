import { defineConfig } from '@playwright/test'

const porta = Number(process.env.PORTA ?? 4173)
const schermo = (name, width, height, hasTouch = true) => ({ name, use: { viewport: { width, height }, hasTouch } })

export default defineConfig({
  testDir: 'prove',
  testMatch: '*.prova.mjs',
  outputDir: process.env.USCITA ?? '.consegne/ultima',
  fullyParallel: true,
  retries: 0, // una prova che passa "a volte" è una prova rotta
  timeout: 20_000,
  expect: { timeout: 3_000 },
  reporter: process.env.ESITO ? [['json', { outputFile: process.env.ESITO }]] : [['list']],
  use: { baseURL: `http://127.0.0.1:${porta}`, browserName: 'chromium', screenshot: 'on', locale: 'it-IT' },
  webServer: { command: 'node scripts/servi.mjs', url: `http://127.0.0.1:${porta}/mappa.html`, env: { PORTA: String(porta), RIF: process.env.RIF ?? '' }, reuseExistingServer: false },
  projects: [
    schermo('telefono', 390, 844),
    schermo('flip', 412, 990),
    schermo('fold', 780, 860),
    schermo('tablet', 820, 1180),
    schermo('computer', 1440, 900, false),
  ],
})
