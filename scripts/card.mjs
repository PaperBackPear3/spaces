// public/card.jpg: what chats show for a link to the app. A picture of the example map, with the name on it.
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'

const PORT = '4391', url = `http://127.0.0.1:${PORT}/?demo`
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT }, stdio: 'ignore' })
try {
  for (let i = 0; i < 100; i++) { try { await fetch(url); break } catch { await new Promise((ok) => setTimeout(ok, 200)) } }
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 630 }, locale: 'it-IT' })
  await page.goto(url); await page.waitForFunction(() => window.spaces && !window.spaces.state().moving)
  await page.evaluate(() => {
    for (const e of document.body.children) if (e.id !== 'map') e.style.display = 'none'
    const t = document.createElement('div')
    t.textContent = 'spaces'
    t.style.cssText = 'position:fixed;inset:0;margin:auto;width:max-content;height:max-content;padding:16px 44px 26px;border-radius:99px;background:#fff;box-shadow:0 8px 40px #443f5c40;color:#443f5c;font:600 84px/1 "Playpen Sans"'
    document.body.append(t)
  })
  await page.waitForTimeout(600)
  await page.screenshot({ path: 'public/card.jpg', type: 'jpeg', quality: 86 })
  await browser.close()
} finally { server.kill() }
