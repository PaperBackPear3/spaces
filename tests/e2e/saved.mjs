// A map that was already saved on this device, opened again as every day.
import { test as base, expect } from '@playwright/test'
import { Hands } from './hands.mjs'

const S = '000000001-0000-test'
export const fields = (v) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, [x, S]]))
export const doc = (id, objects) => ({ format: 1, id, objects: Object.fromEntries(Object.entries(objects).map(([k, v]) => [k, fields(v)])) })
export const NAMES = ['Uno', 'Due', 'Tre', 'Quattro', 'Cinque', 'Sei', 'Sette', 'Otto', 'Nove']
export const nine = (theme) => [
  doc('map', { me: { type: 'me', who: 'test', ...(theme && { theme }) }, ...Object.fromEntries(NAMES.map((n, i) => [n, { type: 'place', x: (i % 3) * 320, y: Math.floor(i / 3) * 320, r: 140 }])) }),
  ...NAMES.map((n) => doc(n, { [n]: { type: 'space', name: n, color: '#b3def5' }, [`${n}-note`]: { type: 'note', parent: n, x: 0.15, y: 0.2, w: 0.3, z: 5, bg: 1, text: `nota ${n}` } })),
]

export const test = base.extend({
  /** Opens the app on these documents. The first visit learns names and colours, the second is the one of every day. */
  visit: async ({ page, hasTouch }, use) => {
    await use(async (docs, visits = 2) => {
      await page.goto('/'); await page.waitForFunction(() => window.spaces)
      await page.evaluate(async (docs) => {
        const db = await new Promise((ok) => { const r = indexedDB.open('spaces'); r.onsuccess = () => ok(r.result) }), t = db.transaction('docs', 'readwrite')
        for (const d of docs) t.objectStore('docs').put({ doc: d, v: 1 }, d.id)
        await new Promise((ok) => { t.oncomplete = ok }); db.close()
      }, docs)
      const hands = new Hands(page, await page.context().newCDPSession(page), !!hasTouch)
      for (let i = 0; i < visits; i++) { await page.reload(); await hands.settle(); await page.waitForTimeout(150) }
      return hands
    })
  },
})
export { expect }
