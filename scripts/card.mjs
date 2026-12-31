// public/card.jpg: what chats show for a link to the app. The tiles of the icon, with the name on them. Run it when the icon changes.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url)).toString('base64')
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
// the name stays in the middle: some chats cut the picture into a square
await page.setContent(`<style>
  @font-face { font-family: Name; src: url(data:font/woff2;base64,${read('node_modules/@fontsource/playpen-sans/files/playpen-sans-latin-700-normal.woff2')}) }
  body { margin: 0; height: 630px; display: grid; place-items: center; background: url(data:image/svg+xml;base64,${read('public/icon.svg')}) center / 630px }
  div { padding: 34px 70px 50px; border-radius: 999px; background: #f6efe0; color: #0f5c4a; font: 700 118px/1 Name }
</style><div>spaces</div>`)
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: 'public/card.jpg', type: 'jpeg', quality: 88 })
await browser.close()
