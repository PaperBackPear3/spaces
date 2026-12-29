// Somebody else's hand, in the example map. Two real people are in shared.e2e.mjs.
import { test, expect } from './hands.mjs'

test('hands: in a shared space the other person moves, elsewhere nobody does', async ({ hands, page }) => {
  await hands.enter('Spazio con Marco')
  await expect.poll(async () => (await hands.state()).hands.map((h) => h.name)).toEqual(['Marco'])
  const [from] = (await hands.state()).hands
  await expect.poll(async () => { const [h] = (await hands.state()).hands; return Math.hypot(h.x - from.x, h.y - from.y) }).toBeGreaterThan(20)
  await hands.tap(page.getByRole('button', { name: /^Esci da/ })); expect((await hands.state()).hands).toEqual([])
  await hands.enter('Idee di Natale'); await page.waitForTimeout(1600); expect((await hands.state()).hands).toEqual([])
})
