import { readFileSync } from 'node:fs'
import { releases } from '../../src/releases.ts'
import { test, expect } from './hands.mjs'

const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))
const [last] = releases

test('releases: the version shown is the one released', async ({ fresh, page }) => {
  await fresh.tap(fresh.button('Profilo e impostazioni'))
  await expect(page.locator('#version')).toContainText(version); expect(last.version).toBe(version)
})

test('releases: the settings tell the version and what is new', async ({ fresh, page }) => {
  await fresh.tap(fresh.button('Profilo e impostazioni')); fresh.within(1)
  for (const n of last.notes.it) await expect(page.locator('#news')).toContainText(n)
  await page.locator('#news li').last().scrollIntoViewIfNeeded(); await expect(page.locator('#news li').last()).toBeInViewport()
})

test('releases: the news speak the chosen language', async ({ fresh, page }) => {
  await fresh.tap(fresh.button('Profilo e impostazioni')); await fresh.tap(fresh.button('English'))
  for (const n of last.notes.en) await expect(page.locator('#news')).toContainText(n)
  await expect(page.locator('#news')).not.toContainText(last.notes.it[0])
})

test('licence: the app says where its code is, and carries the licences of its fonts', { tag: '@layout' }, async ({ hands, page }) => {
  await hands.tap(hands.button('Profilo e impostazioni')); const code = page.locator('#code'), fonts = page.locator('#licences')
  await code.scrollIntoViewIfNeeded(); await expect(code).toContainText('AGPL 3.0'); expect(await code.getAttribute('href')).toBe('https://github.com/PaperBackPear3/spaces')
  const text = await (await page.request.get(await fonts.evaluate((a) => a.href))).text(); for (const w of ['Figtree Project Authors', 'Playpen Sans Project Authors', 'SIL OPEN FONT LICENSE', 'Affero']) expect(text).toContain(w)
  const { width } = page.viewportSize(); for (const l of [code, fonts]) { const b = await l.boundingBox(); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(width) }
})

test('releases: what others wrote is there with its licence', async ({ fresh, page }) => {
  const { dependencies } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')); await fresh.tap(fresh.button('Profilo e impostazioni'))
  const link = page.locator('#licences'), a = await page.request.get(new URL(await link.getAttribute('href'), page.url()).href), text = await a.text()
  for (const [n, v] of Object.entries(dependencies)) expect(text).toContain(`${n} ${v} - `)
  for (const t of ['GNU LESSER GENERAL PUBLIC LICENSE', 'GNU GENERAL PUBLIC LICENSE', 'SIL OPEN FONT LICENSE', 'Apache License', 'github.com/strukturag/libheif/tree/', 'github.com/strukturag/libde265/tree/', 'core-js', 'pako']) expect(text).toContain(t)
  expect(text, 'the licence of fonts that the app does not carry').not.toContain('LIBERATION FONT SOFTWARE')
  await link.scrollIntoViewIfNeeded(); expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44)
})

test('about: privacy and terms are one tap from the settings, in the chosen language', { tag: '@layout' }, async ({ fresh, page }) => {
  await fresh.tap(fresh.button('Profilo e impostazioni')); const { width } = page.viewportSize()
  const both = async (names, id, title) => {
    await expect(page.locator('html')).toHaveAttribute('lang', id) // "Privacy" is the same word in both: it does not say that the language has changed
    for (const [i, file] of ['privacy.html', 'terms.html'].entries()) {
      const link = page.locator(i ? '#terms' : '#privacy'); await link.scrollIntoViewIfNeeded(); await expect(link).toHaveText(names[i])
      const b = await link.boundingBox(); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(width); expect(b.height).toBeGreaterThanOrEqual(44)
      const other = await page.context().newPage(); await other.goto(await link.evaluate((a) => a.href)); expect(new URL(other.url()).pathname).toBe(`/${file}`)
      const part = other.locator(`${new URL(other.url()).hash}`); await expect(part).toHaveAttribute('lang', id); await expect(part.locator('h1')).toHaveText(title[i]); await expect(part.locator('h1')).toBeInViewport()
      await expect(part).toContainText('PaperbackPear'); expect(await other.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); await other.close()
    }
  }
  await both(['Privacy', 'Termini'], 'it', ['Privacy', 'Termini di servizio'])
  await fresh.button('English').scrollIntoViewIfNeeded(); await fresh.tap(fresh.button('English')); await both(['Privacy', 'Terms'], 'en', ['Privacy', 'Terms of service'])
})

test('about: the icon is there in every size it is asked for', async ({ fresh, page }) => {
  const manifest = await (await page.request.get('/manifest.webmanifest')).json(), head = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]').evaluateAll((l) => l.map((a) => a.getAttribute('href')))
  expect(head).toEqual(['icon-small.svg', 'icon-180.png']); fresh.within(0)
  for (const [src, side] of [...manifest.icons.map((i) => [i.src, i.sizes === 'any' ? 0 : parseInt(i.sizes)]), ['icon-small.svg', 0], ['icon-180.png', 180]]) {
    const size = await page.evaluate((s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = no; i.src = s }), src)
    expect(size[0], src).toBe(size[1]); if (side) expect(size[0], src).toBe(side)
  }
})
