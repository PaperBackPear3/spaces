import { readFileSync } from 'node:fs'
import { test, expect } from './hands.mjs'

/**
 * Writes down what one frame draws on the map, instead of taking a picture of it: the same on every computer, with or without a graphics card.
 * A pattern is known by its colour, a shape by how it was traced.
 */
const recorder = () => {
  const tags = new WeakMap(), fills = new WeakMap(), log = (window.__drawn = [])
  const sum = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36) }
  const say = (v) => typeof v === 'number' ? +v.toPrecision(3) : v && typeof v === 'object' ? tags.get(v) ?? (Array.isArray(v) ? v.map(say).join() : 'object') : v
  const P = CanvasRenderingContext2D.prototype
  for (const k of ['moveTo', 'lineTo', 'quadraticCurveTo', 'closePath', 'roundRect', 'arc']) { const f = Path2D.prototype[k]; Path2D.prototype[k] = function (...a) { tags.set(this, sum((tags.get(this) ?? '') + k + a.map(say).join())); return f.apply(this, a) } }
  for (const k of Object.getOwnPropertyNames(P)) {
    const d = Object.getOwnPropertyDescriptor(P, k)
    if (k === 'canvas' || k === 'measureText') continue
    if (d.set) Object.defineProperty(P, k, { ...d, set(v) { if (k === 'fillStyle' && typeof v === 'string') fills.set(this.canvas, v); if (this.canvas.id === 'map') log.push(`${k}=${say(v)}`); d.set.call(this, v) } })
    else if (typeof d.value === 'function') P[k] = function (...a) { const r = d.value.apply(this, a); if (k === 'createPattern') tags.set(r, `pattern ${fills.get(a[0])}`); if (this.canvas.id === 'map' && k !== 'createPattern') log.push(`${k}(${a.map(say).join()})`); return r }
  }
  window.__frame = () => { log.length = 0; dispatchEvent(new Event('resize')); return { calls: log.length, sum: sum(log.join('\n')), log: [...log] } }
}

const before = JSON.parse(readFileSync(new URL('pastel.json', import.meta.url), 'utf8'))
test('looks: pastel is what it was', { tag: '@layout' }, async ({ page, hands }) => {
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00')) // the calendar shows the month one is in
  await page.addInitScript(recorder); await page.reload(); await hands.settle(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(200)
  const now = {}, look = async (k) => { const { calls, sum } = await page.evaluate(() => window.__frame()); now[k] = `${calls} ${sum}` }
  await look('map')
  await hands.enter('Spazio con Marco'); await look('a space'); await hands.tap(await hands.space('Spazio con Marco / Musica')); await look('one inside another')
  await hands.tap(page.locator('#exit')); await hands.tap(page.locator('#exit')); await hands.hold(await hands.space('Ricette')); await look('chosen')
  const { width, height } = page.viewportSize()
  expect(now, 'drawn as in 0.4.2: if pastel changes on purpose, these are the new values of pastel.json').toEqual(before[`${width}x${height}`])
})
