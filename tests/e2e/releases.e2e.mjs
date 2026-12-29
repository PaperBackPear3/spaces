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
