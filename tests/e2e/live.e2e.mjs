// Two people in the same space, now: what one does the other sees, without anybody asking for it.
import { docs, put } from './device.mjs'
import { expect, sync, test, together } from './served.mjs'

const cell = (g, i) => ({ x: g.x - g.w / 2 + g.w * (0.06 + (0.88 * ((i % 3) + 0.5)) / 3), y: g.y - g.h / 2 + g.w * (0.06 + (0.88 * (Math.floor(i / 3) + 0.5)) / 3) })
const game = async (w) => (await w.state()).items.find((i) => i.type === 'game')
const moves = async (w) => Object.keys((await game(w))?.o ?? {}).filter((k) => /^m\d+_/.test(k)).length
/** The usual look comes every fifteen seconds: arriving within this means that somebody was told. */
const soon = { timeout: 5_000 }
const add = async (w) => { await w.tap(w.button('Aggiungi')); await w.tap(w.button('Tris')); await expect.poll(() => game(w)).toBeDefined() }
/** Who has not added the board says first that they want to play. A small one comes closer, and only then takes the move. */
const play = async (w, i, n) => expect(async () => { if (await moves(w) < n) await w.tap(cell(await game(w), i)); expect(await moves(w)).toBe(n) }).toPass({ timeout: 8_000 })
const match = async (anna, bea) => {
  await add(anna); await expect.poll(() => game(bea), soon).toBeDefined()
  await play(anna, 0, 1); await expect.poll(() => moves(bea), soon).toBe(1); await bea.tap(await game(bea)); await bea.tap(bea.button('Gioca')); await play(bea, 4, 2); await expect.poll(() => moves(anna), soon).toBe(2)
  await play(anna, 1, 3); await expect.poll(() => moves(bea), soon).toBe(3); await play(bea, 8, 4); await play(anna, 2, 5).catch(() => {}); await expect.poll(() => moves(anna), soon).toBe(5); await expect.poll(() => moves(bea), soon).toBe(5)
}

test('live: a match between two people, one move after the other', async ({ person, drive }) => {
  test.setTimeout(90_000); const { anna, bea } = await together({ person, drive }); await match(anna, bea)
  // whose seat it is, is what the storage calls that person: what the app calls them may have been copied with a map
  const { o } = await game(bea); expect([o['s0_0'], o['s0_1']]).toEqual(['p-anna', 'p-bea'])
})

test('live: a match between two accounts that carry a copy of the same map', async ({ person, drive }) => {
  test.setTimeout(90_000); const { anna, bea } = await together({ person, drive }), me = async (w) => (await docs(w.page)).map
  // two accounts used on one device before 0.7.1: the app calls both the same way
  const map = await me(bea), [, stamp] = map.me.who, [who] = (await me(anna)).me.who; map.me.who = [who, stamp.replace(/[^-]+$/, 'ffffffff')]
  await put(bea, [{ format: 1, id: 'map', objects: map }]); if ((await bea.state()).here !== 'Vacanza') await bea.tap(await bea.space('Vacanza')); await sync(bea); expect((await me(bea)).me.who[0]).toBe(who)
  await match(anna, bea); const { o } = await game(bea); expect([o['s0_0'], o['s0_1']]).toEqual(['p-anna', 'p-bea'])
})

test('live: who comes in for the first time is noticed at the usual look, and from then on it is live', async ({ person, drive }) => {
  test.setTimeout(90_000); const { anna, bea } = await together({ person, drive }, { waiting: true })
  // a round of everything takes three minutes: a look at the space one is in, fifteen seconds
  await expect.poll(async () => (await anna.space('Vacanza'))?.shared ?? (await anna.state()).spaces.find((x) => x.path === 'Vacanza')?.shared, { timeout: 30_000 }).toBe(true)
  await match(anna, bea)
})

test('live: a note, and what is changed in it', async ({ person, drive }) => {
  test.setTimeout(90_000); const { anna, bea } = await together({ person, drive }), notes = async (w) => (await w.state()).items.filter((i) => i.type === 'note').map((i) => i.text)
  await anna.tap(anna.button('Aggiungi')); await anna.tap(anna.button('Scrivi')); await anna.page.keyboard.type('ciao'); await anna.page.keyboard.press('Escape'); await expect.poll(() => notes(bea), soon).toEqual(['ciao'])
})

test('live: with a server of before everything goes on as before', async ({ person, drive }) => {
  test.setTimeout(90_000)
  const { anna, bea } = await together({ person, drive }, { before: true })
  await add(bea); await sync(bea); await sync(anna); await expect.poll(() => game(anna)).toBeDefined()
  expect(await bea.page.evaluate(() => window.__sent.filter((m) => m === '["news"]').length)).toBe(0)
})

test('live: with ?speed it says how long it took to get there, and never what it was', async ({ person, drive }) => {
  test.setTimeout(90_000); const { anna, bea } = await together({ person, drive }), times = (w) => w.page.evaluate(() => window.spaces.times())
  for (const w of [anna, bea]) { await w.page.goto('/?speed'); await w.settle(); if ((await w.state()).here !== 'Vacanza') await w.tap(await w.space('Vacanza')); await expect(w.page.locator('#speed')).toBeVisible() }
  await sync(anna); await sync(bea)
  await expect(async () => { await anna.tap(anna.button('Aggiungi')); await anna.tap(anna.button('Tris')); await expect.poll(async () => Math.min((await times(bea)).shown.length, (await times(anna)).sent.length), { timeout: 4_000 }).toBeGreaterThan(0) }).toPass({ timeout: 30_000 })
  const a = await times(anna), b = await times(bea); expect(Object.keys(a.sent[0])).toEqual(['first', 'wait', 'ask', 'write']); for (const n of [...a.sent.flatMap(Object.values), ...b.shown]) expect(Number.isInteger(n) && n >= 0).toBe(true)
  await expect(anna.page.locator('#speed')).toContainText('Mandato in'); await expect(bea.page.locator('#speed')).toContainText('Arrivato in')
})

const said = (w, what) => w.page.evaluate((what) => window.__sent.filter((m) => m.startsWith(`["${what}"`)), what)
/** Nothing that is written arrives on the storage until it is let go. */
const held = async (w) => { let go; const until = new Promise((ok) => { go = ok }); await w.page.context().route('https://www.googleapis.com/upload/**', async (r) => { await until; await r.fallback() }); return go }
const write = async (w, text) => { await w.tap(w.button('Aggiungi')); await w.tap(w.button('Scrivi')); await w.page.keyboard.type(text); await w.page.keyboard.press('Escape') }
const notes = async (w) => (await w.state()).items.filter((i) => i.type === 'note').map((i) => i.text).sort()
/** Both have the key: it goes to the storage with the first thing that somebody does. */
const ready = async (anna, bea) => { await add(anna); for (const w of [anna, bea]) await expect.poll(async () => !!Object.values(await docs(w.page)).find((d) => d.lock?.k), { timeout: 20_000 }).toBe(true); await sync(anna); await sync(bea) }

test('live: what one does is seen before it is saved, and the server cannot read it', async ({ person, drive }) => {
  test.setTimeout(90_000); const { anna, bea } = await together({ person, drive }); await ready(anna, bea)
  const go = await held(anna); await write(anna, 'segreto'); await expect.poll(() => notes(bea), soon).toEqual(['segreto'])
  const told = await said(anna, 'change'); expect(told.length).toBeGreaterThan(0)
  for (const m of told) { expect(m).toMatch(/^\["change","[\w-]+"\]$/); expect(m + Buffer.from(m.slice(11, -2), 'base64url').toString('latin1')).not.toMatch(/segreto|note|Vacanza/) }
  // and it is saved as always: nobody has to be there for it to stay
  go(); await sync(anna); await sync(bea); expect(await notes(anna)).toEqual(['segreto']); await bea.page.reload(); await bea.settle(); if ((await bea.state()).here !== 'Vacanza') await bea.tap(await bea.space('Vacanza')); await expect.poll(() => notes(bea)).toEqual(['segreto'])
})

test('live: who sees it and stays alone still has it saved', async ({ person, drive }) => {
  test.setTimeout(120_000); const { anna, bea, doc } = await together({ person, drive }); await ready(anna, bea)
  await held(anna); await write(anna, 'solo detto'); await expect.poll(() => notes(bea), soon).toEqual(['solo detto']); await anna.page.close()
  const there = () => JSON.stringify(drive.files.get(doc)).includes('solo detto') || Buffer.from(drive.files.get(doc).content ?? '').includes('solo detto')
  await write(bea, 'mia'); await sync(bea); expect(await notes(bea)).toEqual(['mia', 'solo detto'])
  const carla = await bea.page.context().newPage(); await carla.close(); await expect.poll(there, { timeout: 80_000 }).toBe(true)
})

test('live: next to a server of 0.8.0 the word still arrives, and no change is given to it', async ({ person, drive }) => {
  test.setTimeout(90_000); const { anna, bea } = await together({ person, drive }, { changes: false }); await write(bea, 'ciao'); await expect.poll(() => notes(anna), soon).toEqual(['ciao'])
  expect(await said(bea, 'change')).toEqual([]); expect((await said(bea, 'news')).length).toBeGreaterThan(0)
})

test('live: the key is not a thing: nobody sees it, also through a link, and it stays there', async ({ person, drive }) => {
  test.setTimeout(90_000); const { anna, bea, doc, folder } = await together({ person, drive }); await write(anna, 'ciao'); await sync(anna); await sync(bea); await expect.poll(() => notes(bea)).toEqual(['ciao'])
  const file = drive.files.get(doc), there = () => JSON.parse(new TextDecoder().decode(file.content)), things = async (w) => (await w.state()).items.map(({ id, type, x, y }) => [id, type, Math.round(x), Math.round(y)]), look = async (w) => { await w.settle(); return (await w.page.locator('canvas').first().screenshot()).toString('base64') }
  const space = (w) => w.page.evaluate(() => { const { spaces, items, picked, dump } = window.spaces.state(); return [spaces.length, items.length, picked.length, dump] })
  const adds = (id, fields) => { const d = there(), at = `${(Date.now() + 5_000).toString(36).padStart(9, '0')}-0000-ffffffff`; d.objects[id] = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, [v, at]])); file.content = new TextEncoder().encode(JSON.stringify(d)); file.rev++ }
  const comes = async (w, id) => { await expect(async () => { await sync(w); expect(Object.values(await docs(w.page)).some((d) => d[id]?.type?.[0] === (id === 'lock' ? 'lock' : 'strange') && (id !== 'lock' || d.lock.k[0] === 'x'.repeat(43)))).toBe(true) }).toPass({ timeout: 20_000 }); await w.settle() }
  await anna.page.close(); await bea.page.mouse.move(5, 5); await bea.page.waitForTimeout(1500)
  const was = [await things(bea), await space(bea), await look(bea)]
  adds('lock', { type: 'lock', k: 'x'.repeat(43), with: 'p-anna p-bea' }); await comes(bea, 'lock'); expect([await things(bea), await space(bea)]).toEqual(was.slice(0, 2)); expect(await look(bea) === was[2], 'the same picture').toBe(true)
  // who goes on writing gives it back as it was
  await write(bea, 'poi'); await sync(bea); expect(there().objects.lock.k[0]).toBe('x'.repeat(43)); expect(JSON.stringify(there())).toContain('poi')
  drive.share(folder, 'anyone', 'reader'); const pack = [...drive.files.values()].find((f) => f.appProperties.kind === 'pack' && f.parents.includes(folder)).id
  const carlo = await person('carlo', `#look=drive.${doc}.${pack}`); await expect.poll(async () => (await carlo.state()).here).toBe('Vacanza'); await expect.poll(async () => (await things(carlo)).map((t) => t[1])).toEqual(['note', 'note'])
  // something else that is not known is seen: this test would notice
  adds('strano', { type: 'strange', parent: there().id, x: 0.3, y: 0.3, w: 0.2, z: 9 }); await comes(bea, 'strano'); expect((await things(bea)).map((t) => t[1]).sort()).toEqual(['note', 'note', 'strange'])
})
