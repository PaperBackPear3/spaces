import { readFileSync } from 'node:fs'
import { test, expect } from './hands.mjs'
import cutouts from '../../src/themes/cutouts.ts'
import { themeOf } from '../../src/themes/engine.ts'
import mosaic from '../../src/themes/mosaic.ts'
import notebook from '../../src/themes/notebook.ts'
import pastel from '../../src/themes/pastel.ts'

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

/* ---------- every look ---------- */

const LOOKS = { Pastello: themeOf(pastel), Ritagli: themeOf(cutouts) }, TILES = { Mattonelle: themeOf(mosaic), Quaderno: themeOf(notebook) }
const crayon = (hands) => hands.page.locator('#crayon')
async function wear(hands, name) {
  await hands.tap(crayon(hands)); await hands.tap(hands.button(name)); await hands.tap(crayon(hands))
  expect((await hands.state()).look).toBe((LOOKS[name] ?? TILES[name]).id); hands.count = 0
}
const top = async (hands) => (await hands.state()).spaces.filter((s) => !s.path.includes(' / '))
/** Those with room all around on the screen: at the sides, buttons are pushed back in. */
const inTheMiddle = async (hands) => { const { width, height } = hands.page.viewportSize(); return (await top(hands)).filter((s) => s.x - s.r > 40 && s.x + s.r < width - 40 && s.y - s.r > 170 && s.y + s.r < height - 110) }
/** What is chosen is a little bigger. */
const POPPED = 1.05
const middle = async (k) => { const b = await k.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
const from = (s, p) => ({ d: Math.hypot(p.x - s.x, p.y - s.y), a: Math.atan2(p.y - s.y, p.x - s.x) })

test('looks: two taps to change it, and it stays', async ({ fresh, page }) => {
  await fresh.hold(await fresh.emptySpot()); await fresh.tap(page.locator('#exit')) // on an empty map there is nothing to colour
  expect((await fresh.state()).look).toBe(LOOKS.Pastello.id); fresh.count = 0
  await fresh.tap(crayon(fresh)); await fresh.tap(fresh.button('Ritagli')); fresh.within(2)
  await expect(fresh.button('Ritagli')).toHaveAttribute('aria-pressed', 'true'); await expect(fresh.button('Pastello')).toHaveAttribute('aria-pressed', 'false')
  expect((await fresh.state()).look).toBe(LOOKS.Ritagli.id); await fresh.keyboardNeverOpened()
  await page.evaluate(() => window.spaces.flush()); await page.reload(); await fresh.settle()
  expect((await fresh.state()).look).toBe(LOOKS.Ritagli.id)
})

test('looks: undo brings the one before back', async ({ hands }) => {
  await wear(hands, 'Ritagli'); await hands.tap(hands.button('Annulla')); expect((await hands.state()).look).toBe(LOOKS.Pastello.id)
})

test('looks: an older map opens as it was', async ({ fresh, page }) => {
  // what 0.4 saved: nothing about looks, colours as they were chosen, one of them not among the crayons
  const o = (v) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, [x, '000000001-0000-old']])), a = 'a'.repeat(20), b = 'b'.repeat(20)
  const docs = [{ format: 1, id: 'map', objects: { me: o({ type: 'me', who: 'old', name: 'Ada' }), sheet: o({ type: 'sheet', color: '#eefaf2' }), [a]: o({ type: 'place', x: -150, y: 0, r: 120 }), [b]: o({ type: 'place', x: 150, y: 0, r: 120 }), [`mine_${b}`]: o({ type: 'mine', color: '#bccbf7' }) } },
    { format: 1, id: a, objects: { [a]: o({ type: 'space', name: 'Orto', color: '#d3e8ae' }) } }, { format: 1, id: b, objects: { [b]: o({ type: 'space', name: 'Cantina', color: '#123456' }) } }]
  await fresh.tap(fresh.button('Profilo e impostazioni'))
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), fresh.tap(fresh.button('Carica una copia'))])
  await chooser.setFiles({ name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'spaces', format: 1, docs, files: [] })) })
  await expect.poll(async () => (await fresh.state()).spaces.length).toBe(2); await expect(page.getByText('Copia caricata')).toBeVisible(); await fresh.settle() // it is all there when the app says so
  const colors = async () => (await top(fresh)).map((s) => [s.path, s.colAll, s.colMine]).sort(), before = await colors(), sheet = () => page.evaluate(() => [...document.getElementById('map').getContext('2d').getImageData(8, 200, 1, 1).data].slice(0, 3))
  expect((await fresh.state()).look).toBe(LOOKS.Pastello.id); expect(before).toEqual([['Cantina', '#123456', '#bccbf7'], ['Orto', '#d3e8ae', null]]); await expect.poll(sheet).toEqual([0xee, 0xfa, 0xf2])
  // another look and back: what is written stays what it was
  await wear(fresh, 'Ritagli'); expect(await colors()).toEqual(before); await wear(fresh, 'Pastello'); expect(await colors()).toEqual(before); await expect.poll(sheet).toEqual([0xee, 0xfa, 0xf2])
})

test('looks: nothing is fetched', async ({ hands, page }) => {
  await page.waitForLoadState('networkidle') // what opening the app needs has arrived
  const asked = []; page.on('request', (r) => asked.push(r.url()))
  for (const name of ['Ritagli', 'Pastello', 'Ritagli']) await wear(hands, name)
  // not even from here; other sites are refused by the hands of every test, this one too
  await page.waitForTimeout(300); expect(asked).toEqual([])
})

for (const name of ['Ritagli', 'Mattonelle', 'Quaderno']) test.describe(name, () => { test('looks: everything is there in every look', async ({ hands, page }) => {
  const words = (k) => page.locator(k).evaluateAll((l) => l.filter((b) => b.checkVisibility()).map((b) => b.getAttribute('aria-label') ?? b.textContent))
  const one = (await inTheMiddle(hands))[0].path, tour = async () => {
    const seen = {}, note = async (k, where) => { seen[k] = await words(where) }
    await note('buttons', 'button:not(#nav button)')
    await hands.tap(hands.button('Aggiungi')); await note('menu', '#menu > *'); await page.keyboard.press('Escape')
    await hands.tap(hands.button('Profilo e impostazioni')); await note('settings', '#settings button'); await hands.tap(hands.button('Chiudi le impostazioni'))
    await hands.hold(await hands.space(one)); await note('a space', '#around > *, #shape'); await page.keyboard.press('Escape')
    for (const path of ['Vacanza', 'Spazio con Marco']) {
      await hands.enter(path); await note(path, 'button:not(#nav button)')
      const { width, height } = page.viewportSize()
      for (const type of new Set((await hands.state()).items.filter((i) => i.in === path).map((i) => i.type))) {
        const i = (await hands.state()).items.find((i) => i.in === path && i.type === type && i.x > 10 && i.x < width - 10 && i.y > 80 && i.y < height - 100)
        if (i) { await hands.hold(i); await note(`${path} ${type}`, '#around > *, #shape'); await page.keyboard.press('Escape') }
      }
      await hands.tap(crayon(hands)); await note(`colours ${path}`, '#look button'); await hands.tap(crayon(hands)); await hands.tap(page.locator('#exit'))
    }
    await hands.tap(page.locator('#toDump')); await note('dump', '#dump button'); await page.keyboard.press('Escape'); await hands.settle()
    return seen
  }
  const usual = await tour(); expect(Object.values(usual).every((l) => l.length), JSON.stringify(usual)).toBe(true)
  const { buttons: before, ...others } = usual
  await wear(hands, name); const { buttons, ...rest } = await tour()
  // the tiles show more of what is inside: what was in sight before has to be there, the same
  expect(buttons.filter((b) => b !== 'Annulla')).toEqual(before); expect(Object.keys(rest)).toEqual(expect.arrayContaining(Object.keys(others)))
  // with the colours of a space there are the looks: the one of the map is "as around it", and its place is taken by the usual one
  for (const k in others) { const l = others[k].filter((b) => b !== 'Annulla'), now = rest[k].filter((b) => b !== 'Annulla'); if (!k.startsWith('colours ')) expect(now, k).toEqual(l); else expect(now.sort(), k).toEqual(l.map((b) => (b === name ? 'Pastello' : b)).sort()) }
  // a match goes on with the same moves
  await hands.enter('Spazio con Marco'); const g = (await hands.state()).items.find((i) => i.type === 'game'); await hands.tap(g); await hands.tap(hands.button('Gioca')); await hands.tap((await hands.state()).items.find((i) => i.id === g.id)); await expect(hands.button('Annulla')).toBeVisible()
}) })

for (const [name, look] of Object.entries(LOOKS)) test.describe(name, () => {
  test('looks: the handle sits on the edge', { tag: '@layout' }, async ({ hands, page }) => {
    await wear(hands, name); const all = await inTheMiddle(hands); expect(all.length).toBeGreaterThan(0)
    for (const s of all) {
      await hands.hold(s); await page.waitForTimeout(300); const { d, a } = from(s, await middle(page.locator('#shape')))
      expect(Math.abs(d - s.r * POPPED * look.edge(s.seed, a)), `${s.path}: from the middle of the handle to the edge`).toBeLessThan(14); await page.keyboard.press('Escape')
    }
  })

  test('looks: the choices follow the edge', { tag: '@layout' }, async ({ hands, page }) => {
    await wear(hands, name)
    // four buttons need this much on each side: nearer to the screen's edge they are pushed back in
    const { width } = page.viewportSize(), all = (await inTheMiddle(hands)).filter((s) => s.x > 160 && s.x < width - 160); expect(all.length).toBeGreaterThan(0)
    for (const s of all) {
      await hands.hold(s); await page.waitForTimeout(300)
      const gaps = []; for (const k of await page.locator('#around > *').all()) { const { d, a } = from(s, await middle(k)); gaps.push(d - s.r * look.edge(s.seed, a)) }
      // half a button is 36: none has its middle on the space, and the nearest is close by
      expect(Math.min(...gaps), `${s.path}: ${gaps.map(Math.round)}`).toBeGreaterThan(20); expect(Math.min(...gaps)).toBeLessThan(36 + 24); await page.keyboard.press('Escape')
    }
  })

  test('looks: the outline follows the shape', { tag: '@layout' }, async ({ hands, page }) => {
    await wear(hands, name)
    /** In how many directions, of those not covered by anything, the outline is where the edge says. */
    const around = (s) => page.evaluate(({ s, edges }) => {
      const map = document.getElementById('map'), c = map.getContext('2d'), D = map.width / innerWidth, others = window.spaces.state().spaces.filter((k) => k.path !== s.path && !k.path.includes(' / '))
      let seen = 0, right = 0
      edges.forEach((e, i) => {
        const a = (i / edges.length) * Math.PI * 2, R = s.r * 1.05 * e + 7, at = (d) => [s.x + Math.cos(a) * d, s.y + Math.sin(a) * d], [x, y] = at(R)
        if (x < 4 || y < 4 || x > innerWidth - 4 || y > innerHeight - 4 || document.elementFromPoint(x, y) !== map || others.some((k) => Math.hypot(k.x - x, k.y - y) < k.r * 1.2)) return
        seen++
        for (let d = R - 3; d <= R + 3; d++) { const [x, y] = at(d), [r, g, b] = c.getImageData(Math.round(x * D), Math.round(y * D), 1, 1).data; if (r > 235 && g < 205 && g > 90 && b > 80 && b < g + 8 && r - g > 50) { right++; break } }
      })
      return { seen, right }
    }, { s, edges: Array.from({ length: 48 }, (_, i) => look.edge(s.seed, (i / 48) * Math.PI * 2)) })
    const s = (await inTheMiddle(hands))[0]; await hands.hold(s); await page.waitForTimeout(100)
    const one = await around(s); expect(one.seen).toBeGreaterThan(5); expect(one.right, JSON.stringify(one)).toBe(one.seen)
    await hands.tap(hands.button('Scegline altre')); await page.waitForTimeout(100); const many = await around(s); expect(many.seen).toBeGreaterThan(5); expect(many.right, JSON.stringify(many)).toBe(many.seen)
  })

  test('looks: what is touched is what is seen', async ({ hands, page }) => {
    await wear(hands, name); const all = await top(hands), { width, height } = page.viewportSize(), spots = []
    for (const s of all) for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2, e = look.edge(s.seed, a), at = (d) => ({ x: s.x + Math.cos(a) * s.r * d, y: s.y + Math.sin(a) * s.r * d }), p = at(e)
      if (p.x > 30 && p.x < width - 30 && p.y > 100 && p.y < height - 110 && all.every((k) => k === s || Math.hypot(k.x - p.x, k.y - p.y) > k.r * 1.2)) spots.push({ s, e, inside: at(e - 0.04), outside: at(e + 0.04) })
    }
    // where the edge is farthest from a circle, on both sides: a round space would answer the opposite
    spots.sort((a, b) => a.e - b.e); const low = spots[0], high = spots.at(-1); expect([low.e < 0.97, high.e > 1.01]).toEqual([true, true])
    for (const { s, inside, outside } of [low, high]) {
      await hands.tap(outside); expect((await hands.state()).here, 'just outside').toBe('')
      await page.waitForTimeout(420) // not two taps in a row
      await hands.tap(inside); expect((await hands.state()).here, 'just inside').toBe(s.path); await hands.tap(page.locator('#exit'))
    }
  })

  test('looks: several things, in every look', async ({ hands, page }) => {
    await wear(hands, name); const [a, b] = (await inTheMiddle(hands)).concat(await top(hands)).filter((s, i, l) => !s.shared && l.findIndex((k) => k.path === s.path) === i), paths = async () => (await top(hands)).map((s) => s.path).sort(), before = await paths()
    const pick = async () => { await hands.hold(await hands.space(a.path)); await hands.tap(hands.button('Scegline altre')); const k = await hands.space(b.path), { width } = page.viewportSize(); await hands.tap({ x: Math.min(width - 30, Math.max(30, k.x)), y: k.y }); expect((await hands.state()).picked.length).toBe(2) }
    await pick(); await hands.tap(hands.button('Nuovo spazio')); await expect.poll(async () => (await paths()).length).toBe(before.length - 1); await hands.settle()
    await hands.tap(hands.button('Annulla')); await expect.poll(paths).toEqual(before); await hands.settle()
    await pick(); await hands.tap(hands.button('Elimina')); await expect.poll(async () => (await paths()).length).toBe(before.length - 2); await hands.tap(hands.button('Annulla')); await expect.poll(paths).toEqual(before)
  })

  test('looks: a word with no spaces stays inside', async ({ hands, page }) => {
    await wear(hands, name)
    const word = 'precipitevolissimevolmentesupercalifragi'; expect(word.length).toBe(40)
    // a note first, then the name of the space it is in
    await hands.enter('La città nebbiosa'); await hands.tap(hands.button('Aggiungi')); await hands.tap(hands.button('Scrivi')); await page.keyboard.type(word); await page.getByLabel('Testo della nota').blur(); await hands.settle()
    await hands.tap(page.getByLabel('Nome dello spazio')); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type(word); await page.keyboard.press('Enter'); await hands.settle()
    /** Everything written on the map in the last frame: the words, how tall and how wide they are, where. */
    await page.evaluate(() => { const P = CanvasRenderingContext2D.prototype, f = P.fillText, start = P.fillRect; window.__said = []; P.fillRect = function (...a) { if (this.canvas.id === 'map') window.__said = []; return start.apply(this, a) }; P.fillText = function (t, x, y) { if (this.canvas.id === 'map') { const m = this.getTransform(), D = this.canvas.width / innerWidth, px = parseFloat(/([\d.]+)px/.exec(this.font)[1]), w = this.measureText(t).width; window.__said.push({ t, px: (px * m.a) / D, w: (w * m.a) / D, x: (m.a * x + m.e) / D, y: (m.d * y + m.f) / D }) } return f.call(this, t, x, y) } })
    const said = () => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => ok(window.__said))))
    const spot = await hands.emptySpot({ inside: true }); await hands.pan(spot, { x: spot.x, y: spot.y - 30 })
    const n = await hands.thing(word), inNote = (await said()).filter((l) => Math.abs(l.x + l.w / 2 - n.x) < n.w / 2 && Math.abs(l.y - n.y) < n.h / 2 && word.includes(l.t))
    expect(inNote.map((l) => l.t).join('')).toBe(word); for (const l of inNote) expect(l.x - (n.x - n.w / 2) + l.w).toBeLessThan(n.w)
    await hands.tap(page.locator('#exit')); await expect.poll(async () => (await hands.state()).here).toBe(''); await hands.settle()
    // a big one, then smaller and smaller, down to a finger wide
    for (let i = 0; i < 4; i++) {
      const s = await hands.space(word), inside = (l) => s.shows.some((i) => Math.abs(l.x + l.w / 2 - i.x) < i.w / 2 + 2 && Math.abs(l.y - i.y) < i.h / 2 + 2), rows = (await said()).filter((l) => Math.hypot(l.x - s.x, l.y - s.y) < s.r && word.includes(l.t.replace('…', '')) && l.t.length > 1 && !inside(l)), all = rows.map((l) => l.t).join('')
      expect(rows.length, `${Math.round(s.r)} wide`).toBeGreaterThan(1); expect(all === word || (all.endsWith('…') && word.startsWith(all.slice(0, -1))), all).toBe(true); if (s.r > 45) expect(all).toBe(word)
      for (const l of rows) { expect(l.px, `${Math.round(s.r)} wide: letters`).toBeGreaterThan(7); expect(l.w).toBeLessThan(s.r * 1.65) }
      if (s.r < 32) break
      await hands.pinch({ x: page.viewportSize().width / 2, y: page.viewportSize().height / 2 }, Math.max(0.6, 28 / s.r))
    }
    expect((await hands.space(word)).r).toBeLessThan(40)
  })
})
