import { test, expect } from './hands.mjs'

/** Counts, for each frame, how many times letters are asked for on the map itself: each time costs as much as many shapes, when their size is new. */
const counting = () => {
  const frames = (window.__frames = []), raf = window.requestAnimationFrame.bind(window), P = CanvasRenderingContext2D.prototype
  let n = 0
  for (const k of ['fillText', 'strokeText']) { const f = P[k]; P[k] = function (...a) { if (this.canvas.id === 'map') n++; return f.apply(this, a) } }
  window.requestAnimationFrame = (f) => raf((t) => { n = 0; f(t); frames.push(n) })
}
const middle = (page) => { const { width, height } = page.viewportSize(); return { x: width / 2, y: height / 2 } }
/** A quiet moment: what will be needed for moving is got ready in it. */
const quiet = async (hands) => { await hands.settle(); await hands.page.waitForTimeout(1200) }
const dress = async (page, hands, look) => { await hands.tap(page.locator('#crayon')); await hands.tap(hands.button(look)); await hands.tap(page.locator('#crayon')) }
const picture = (page) => page.evaluate(() => document.getElementById('map').toDataURL())

for (const look of ['Pastello', 'Ritagli', 'Mattonelle']) test(`speed: letters are not made again at every frame of a zoom (${look})`, async ({ page, hands }) => {
  await page.addInitScript(counting); await page.reload(); await hands.settle()
  if (look !== 'Pastello') await dress(page, hands, look)
  await quiet(hands)
  await page.evaluate(() => { window.__frames.length = 0 }); await hands.pinch(middle(page), 1.25); await page.waitForTimeout(200)
  const frames = await page.evaluate(() => window.__frames)
  expect(frames.length).toBeGreaterThan(2)
  expect(Math.max(...frames), `when it stops they are the real ones: ${frames.join(' ')}`).toBeGreaterThan(4)
  expect(frames.filter((n) => n > 0).length, `letters in each frame: ${frames.join(' ')}`).toBeLessThanOrEqual(2)
})

for (const look of ['Pastello', 'Mattonelle']) test(`speed: when it stops the map is what it would have been without moving (${look})`, async ({ page, hands }) => {
  if (look !== 'Pastello') await dress(page, hands, look)
  await quiet(hands)
  for (const scale of [1.8, 0.8]) {
    await hands.pinch(middle(page), scale); await page.waitForTimeout(300)
    const now = await picture(page)
    await page.evaluate(() => dispatchEvent(new Event('resize')))
    expect(await picture(page) === now, `after ${scale}`).toBe(true)
  }
  await hands.tap(await hands.space('Ricette')); await page.waitForTimeout(300)
  const now = await picture(page); await page.evaluate(() => dispatchEvent(new Event('resize'))); expect(await picture(page) === now, 'after flying into a space').toBe(true)
})

test('speed: nothing is drawn while nobody does anything', async ({ page, hands }) => {
  await page.addInitScript(counting); await page.reload(); await quiet(hands)
  await page.evaluate(() => { window.__frames.length = 0 }); await page.waitForTimeout(1500)
  expect(await page.evaluate(() => window.__frames.length)).toBe(0)
})

test('speed: asked for in the address, it says how fast it goes', async ({ page, hands }) => {
  await expect(page.locator('#speed')).toHaveCount(0)
  await page.goto('/?demo&speed'); await quiet(hands)
  const pill = page.locator('#speed')
  await expect(pill).toContainText('Muovi la mappa')
  await expect(async () => { for (const s of [1.5, 0.7]) await hands.pinch(middle(page), s); await expect(pill).toContainText(/Schermo: \d+ al secondo/, { timeout: 600 }) }).toPass({ timeout: 12_000 })
  await hands.tap(pill); await expect(pill).toContainText('Come prima'); await expect(pill).toContainText('Muovi la mappa')
})
