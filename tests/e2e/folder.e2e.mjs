// One folder for everything, one thing to choose for who is invited, and the photos asked for when one wants to see them. The storage is pretend.
import { readFileSync } from 'node:fs'
import { add, build } from '../../src/storage/drive/pack.ts'
import { Clock, newDoc, write } from '../../src/core/document.ts'
import { expect, connect, named, ownSpace, sync, test } from './people.mjs'

const ICON = readFileSync(new URL('../../public/icon-180.png', import.meta.url)), FOLDER = 'application/vnd.google-apps.folder'
const alive = (drive, user = 'anna') => [...drive.files.values()].filter((f) => !f.trashed && f.owner === user)
const path = (drive, f) => { const p = drive.files.get(f.parents[0]); return p ? `${path(drive, p)}/${f.name}` : f.name }
const paths = (drive, user) => alive(drive, user).map((f) => path(drive, f)).sort()
const of = (drive, kind, name) => alive(drive).filter((f) => f.appProperties.kind === kind && f.appProperties.doc !== 'map' && (!name || f.name === name))
/** What somebody else can open, however deep it is. */
const sees = (drive, user) => alive(drive).filter((f) => { for (let x = f; x; x = drive.files.get(x.parents[0])) if (x.shared.has(user)) return true; return false }).map((f) => f.name).sort()
const text = (f) => new TextDecoder().decode(f.content), windows = (who) => who.page.evaluate(() => window.__windows ?? [])
const wrote = async (who, t) => { await who.tap(who.button('Aggiungi')); await who.tap(who.button('Scrivi')); await who.page.keyboard.type(t); await who.page.getByLabel('Testo della nota').blur(); await sync(who) }
const photo = async (who, name) => { await who.page.locator('#file').setInputFiles({ name, mimeType: 'image/png', buffer: ICON }); await expect.poll(async () => (await who.thing(name))?.o.ref).toBeTruthy(); await sync(who) }
const invite = async (who) => { await who.tap(who.button('Condividi')); await who.page.keyboard.type('bea@example.com'); await who.page.keyboard.press('Enter'); await expect(who.page.locator('#toast')).toContainText('Invito mandato'); const [{ path: name }] = (await who.state()).spaces; if ((await who.state()).here !== name) await who.tap(await who.space(name)); expect((await who.state()).here).toBe(name) }
const link = (drive) => `#invite=drive.${of(drive, 'doc')[0].id}.${of(drive, 'pack')[0].id}`
const inside = (who, name) => expect.poll(async () => (await who.state()).here, { timeout: 8000 }).toBe(name)
const shot = async (who, name, info) => { await who.settle(); const p = info.outputPath(`${name}.png`); await who.page.screenshot({ path: p }); await info.attach(name, { path: p, contentType: 'image/png' }) }

const packOf = (id, photo) => { const empty = build(id, [], []); return photo ? add(empty, { doc: id, items: [], start: empty.size }, 'mare', new Blob([ICON], { type: 'image/png' })) : empty }
/** The photos that are not there: those to ask for, and those lost. */
const lacking = async (who, how) => (await who.state()).items.filter((i) => i.lacks === how).map((i) => i.text).sort()

/** A Drive as 0.8.0 left it: loose files, and a folder only for what is shared. */
async function before(drive, spaces, user = 'anna') {
  let n = 0; const put = (f) => { const x = { id: `oldfile${user}${String(++n).padStart(6, '0')}`, owner: user, createdTime: new Date(drive.now).toISOString(), rev: n, content: new Uint8Array(), trashed: false, parents: [`root-${user}`], appProperties: {}, shared: new Map(), granted: new Set([user]), ...f }; drive.now += 1000; drive.files.set(x.id, x); return x }
  const clock = new Clock('old', () => drive.now), docOf = (id, objects) => { const d = newDoc(id); for (const [k, o] of Object.entries(objects)) write(d, clock, k, o); return d }, two = async (id, name, objects, at) => {
    const pack = put({ name: `${name} – immagini.pack`, mimeType: 'application/x-spaces-pack', appProperties: { doc: id, kind: 'pack' }, content: new Uint8Array(await packOf(id, !!objects.p).arrayBuffer()), ...at })
    const doc = put({ name: `${name}.json`, mimeType: 'application/json', appProperties: { doc: id, kind: 'doc' }, content: new TextEncoder().encode(JSON.stringify(docOf(id, objects))), ...at }); return { doc, pack }
  }
  const map = {}, made = {}
  for (const [i, { id, name, people = [] }] of spaces.entries()) {
    map[id] = { type: 'place', x: i * 420, y: 0, r: 150 }
    const folder = people.length ? put({ name, mimeType: FOLDER, appProperties: { doc: id, kind: 'folder' }, shared: new Map(people.map((p) => [p, 'writer'])) }) : undefined
    made[name] = { folder, ...await two(id, name, { [id]: { type: 'space', name }, n: { type: 'note', text: `nota di ${name}`, parent: id, x: -0.3, y: -0.3, w: 0.4 }, p: { type: 'photo', ref: 'mare', name: `foto di ${name}`, aspect: 1, parent: id, x: 0.3, y: 0.2, w: 0.5 } }, folder && { parents: [folder.id] }) }
    for (const f of [made[name].doc, made[name].pack]) for (const p of people) f.granted.add(p)
  }
  await two('map', 'Mappa', map); return made
}

test('folder: everything is in one place', async ({ person, drive }, info) => {
  const anna = await ownSpace(person); await wrote(anna, 'pomodori')
  await expect.poll(() => paths(drive)).toEqual(['spaces', 'spaces/Mappa', 'spaces/Orto', 'spaces/Orto/Orto'])
  await photo(anna, 'mare.png'); await expect.poll(() => paths(drive)).toEqual(['spaces', 'spaces/Mappa', 'spaces/Orto', 'spaces/Orto/Orto', 'spaces/Orto/Orto – foto'])
  // the same person on another device, with nothing on it
  const other = await person('anna'); await connect(other); await sync(other); await other.tap(other.button('Chiudi le impostazioni')); await other.tap(await other.space('Orto')); expect((await other.thing('pomodori')).in).toBe('Orto'); await expect.poll(async () => (await other.thing('mare.png'))?.in).toBe('Orto'); expect(paths(drive).length).toBe(5); await shot(other, 'other', info)
})

test('folder: what was there moves in, also after a stop', async ({ person, drive }, info) => {
  const made = await before(drive, [{ id: 'aaaaaaaaaaaaaaaaaaaa', name: 'Orto' }, { id: 'bbbbbbbbbbbbbbbbbbbb', name: 'Casa' }, { id: 'cccccccccccccccccccc', name: 'Viaggi' }]), was = Object.values(made).flatMap(({ doc, pack }) => [doc, pack]).map((f) => [f.id, text(f)])
  // the network goes away in the middle: after the third file has moved
  const real = drive.fetch.bind(drive); let moved = 0; drive.fetch = async (u, i) => { if (moved >= 3) return new Response('', { status: 503 }); const r = await real(u, i); if (i.method === 'PATCH' && u.includes('addParents')) moved++; return r }
  const anna = await person('anna'); await anna.tap(anna.button('Profilo e impostazioni')); await anna.tap(anna.button('Collega Google Drive')); await expect.poll(() => moved, { timeout: 10_000 }).toBe(3)
  expect(paths(drive).filter((p) => /^(Orto|Casa|Viaggi)/.test(p)).length, 'some in, some still out').toBeGreaterThan(0); drive.fetch = real
  const other = await person('anna'); await connect(other); await sync(other)
  await expect.poll(() => paths(drive).filter((p) => !/Mappa/.test(p)), { timeout: 10_000 }).toEqual(['spaces', ...['Casa', 'Orto', 'Viaggi'].flatMap((n) => [`spaces/${n}`, `spaces/${n}/${n}`, `spaces/${n}/${n} – foto`])])
  for (const [id, content] of was) { expect(drive.files.get(id).trashed).toBe(false); expect(text(drive.files.get(id))).toBe(content) }
  await other.tap(other.button('Chiudi le impostazioni')); expect((await other.state()).spaces.map((s) => s.path).sort()).toEqual(['Casa', 'Orto', 'Viaggi'])
  await other.tap(await other.space('Orto')); await expect.poll(async () => (await other.thing('nota di Orto'))?.in).toBe('Orto'); await shot(other, 'orto', info)
})

test('folder: sharing one space shows only that one', async ({ person, drive }, info) => {
  const anna = await ownSpace(person); await wrote(anna, 'pomodori'); await anna.tap(anna.page.locator('#exit')); await named(anna, 'Segreto'); await sync(anna); if ((await anna.state()).here) await anna.tap(anna.page.locator('#exit')); await anna.tap(await anna.space('Orto'))
  await invite(anna); expect(sees(drive, 'bea')).toEqual(['Orto', 'Orto', 'Orto – foto']); expect(of(drive, 'folder').map((f) => f.name).sort()).toEqual(['Orto', 'Segreto'])
  expect([...alive(drive).find((f) => f.appProperties.kind === 'spaces').shared]).toEqual([])
  const bea = await person('bea', link(drive)); await bea.tap(bea.button('Entra')); await inside(bea, 'Orto'); expect((await bea.state()).spaces.map((s) => s.path)).toEqual(['Orto']); await shot(bea, 'bea', info)
})

test('folder: who was in stays in', async ({ person, drive }, info) => {
  const { Orto } = await before(drive, [{ id: 'aaaaaaaaaaaaaaaaaaaa', name: 'Orto', people: ['bea'] }, { id: 'bbbbbbbbbbbbbbbbbbbb', name: 'Casa' }]), old = `#invite=drive.${Orto.doc.id}.${Orto.pack.id}`, shown = sees(drive, 'bea')
  const bea = await person('bea', old); await bea.tap(bea.button('Entra')); await inside(bea, 'Orto')
  const anna = await person('anna'); await connect(anna); await sync(anna); await expect.poll(() => paths(drive)).toContain('spaces/Casa/Casa'); await sync(anna)
  // what is only hers has gone in; what others can open is where it was, until it is known that they would still be able to
  expect(path(drive, Orto.doc)).toBe('Orto/Orto.json')
  expect([...Orto.folder.shared]).toEqual([['bea', 'writer']]); expect(sees(drive, 'bea')).toEqual(shown)
  await wrote(bea, 'porto io le carte'); await expect(async () => { await sync(anna); expect(text(Orto.doc)).toContain('porto io le carte'); }).toPass({ timeout: 6000 })
  // the same link, for somebody who had not used it yet
  drive.share(Orto.folder.id, 'carla'); const carla = await person('carla', old); await carla.tap(carla.button('Entra')); await inside(carla, 'Orto'); await expect.poll(async () => (await carla.thing('porto io le carte'))?.in).toBe('Orto'); await shot(carla, 'carla', info)
})

test('folder: moved by hand it is still found', async ({ person, drive }, info) => {
  const anna = await ownSpace(person); await wrote(anna, 'pomodori'); await expect.poll(() => paths(drive).length).toBe(4)
  // what she does on the page of the storage
  const home = alive(drive).find((f) => f.appProperties.kind === 'spaces'); drive.files.set('hers-000001', { ...home, id: 'hers-000001', name: 'Documenti', appProperties: {}, granted: new Set() }); home.parents = ['hers-000001']; home.name = 'Le mie cose'; of(drive, 'folder')[0].parents = ['root-anna']; of(drive, 'folder')[0].name = 'Il mio orto'
  await wrote(anna, 'zucchine'); await anna.tap(anna.page.locator('#exit')); await named(anna, 'Casa'); await sync(anna)
  await expect.poll(() => paths(drive)).toEqual(['Documenti', 'Documenti/Le mie cose', 'Documenti/Le mie cose/Casa', 'Documenti/Le mie cose/Casa/Casa', 'Documenti/Le mie cose/Mappa', 'Il mio orto', 'Il mio orto/Orto'])
  const other = await person('anna'); await connect(other); await sync(other); await other.tap(other.button('Chiudi le impostazioni')); expect((await other.state()).spaces.map((s) => s.path).sort()).toEqual(['Casa', 'Orto']); await other.tap(await other.space('Orto')); await expect.poll(async () => (await other.thing('zucchine'))?.in).toBe('Orto'); await shot(other, 'other', info)
})

test('invite: one thing to choose', async ({ person, drive }, info) => {
  const anna = await ownSpace(person); await wrote(anna, 'pomodori'); await invite(anna)
  const bea = await person('bea', link(drive)); await bea.tap(bea.button('Entra')); await inside(bea, 'Orto'); bea.within(1); expect(await windows(bea)).toEqual([['Orto']]); await expect.poll(async () => (await bea.thing('pomodori'))?.in).toBe('Orto'); await shot(bea, 'bea', info)
})

test('invite: photos are asked for once, and only if there are any', async ({ person, drive }, info) => {
  const anna = await ownSpace(person); await wrote(anna, 'pomodori'); await invite(anna)
  const bea = await person('bea', link(drive)); await bea.tap(bea.button('Entra')); await inside(bea, 'Orto'); await expect.poll(async () => (await bea.thing('pomodori'))?.in).toBe('Orto'); await shot(bea, 'none', info)
  for (const n of ['mare.png', 'monte.png']) await photo(anna, n)
  await expect(async () => { await sync(bea); expect((await bea.thing('monte.png'))?.in).toBe('Orto') }).toPass({ timeout: 8000 }); await shot(bea, 'button', info)
  // both have the button; one tap on either, and both are there
  const waiting = () => lacking(bea, 'asks'); await expect.poll(waiting).toEqual(['mare.png', 'monte.png']); bea.count = 0
  await bea.page.evaluate(() => { window.__windows = [] }); await bea.tap(await bea.thing('mare.png')); await expect.poll(waiting).toEqual([]); bea.within(1); expect(await windows(bea)).toEqual([['Orto – foto']]); await shot(bea, 'photos', info)
  // never again: neither for new ones, nor when the app is opened again
  await photo(anna, 'lago.png'); await expect(async () => { await sync(bea); expect((await bea.thing('lago.png'))?.in).toBe('Orto') }).toPass({ timeout: 8000 }); await bea.settle(); expect(await waiting()).toEqual([])
  await bea.page.reload(); await bea.settle(); await sync(bea); await bea.settle(); expect(await waiting()).toEqual([]); expect((await windows(bea)).length).toBe(0)
})

test('invite: without the photos nothing of them is lost', async ({ person, drive }, info) => {
  const anna = await ownSpace(person); await photo(anna, 'mare.png'); await invite(anna); const [pack] = of(drive, 'pack'), rev = pack.rev, refs = () => Object.values(JSON.parse(text(of(drive, 'doc')[0])).objects).filter((o) => !o._deleted?.[0]).map((o) => o.ref?.[0]).filter(Boolean)
  const bea = await person('bea', link(drive)); await bea.tap(bea.button('Entra')); await inside(bea, 'Orto'); await expect.poll(async () => (await bea.thing('mare.png'))?.in).toBe('Orto'); const [was] = refs(), toast = bea.page.locator('#toast')
  await wrote(bea, 'da bea'); expect(refs()).toEqual([was]); expect(pack.rev).toBe(rev)
  // adding one: it is asked for first, then it is there for both
  await bea.page.locator('#file').setInputFiles({ name: 'monte.png', mimeType: 'image/png', buffer: ICON }); await expect(toast).toContainText('Le foto di questo spazio non si vedono ancora'); expect(await bea.thing('monte.png')).toBeFalsy(); await shot(bea, 'asked', info)
  // taking it elsewhere without having seen it would lose it
  await sync(bea); expect(refs()).toEqual([was]); await bea.tap(toast.getByRole('button', { name: 'Mostra foto' })); await expect.poll(async () => (await bea.thing('monte.png'))?.in).toBe('Orto'); await sync(bea); await expect.poll(() => refs().length).toBe(2); expect(refs()).toContain(was)
  for (const r of refs()) expect(text(pack), 'both are in the file').toContain(r)
  await expect(async () => { await sync(anna); expect((await anna.thing('monte.png'))?.in).toBe('Orto') }).toPass({ timeout: 8000 }); await expect.poll(() => lacking(anna, 'lost')).toEqual([]); await shot(anna, 'anna', info)
})

test('invite: who was in has the photos already', async ({ person, drive }, info) => {
  const { Orto } = await before(drive, [{ id: 'aaaaaaaaaaaaaaaaaaaa', name: 'Orto', people: ['bea'] }])
  const anna = await person('anna'); await connect(anna); await sync(anna); expect(path(drive, Orto.pack)).toBe('Orto/Orto – immagini.pack')
  // she had chosen both, some time ago: her app sees them without a window
  const bea = await person('bea', `#invite=drive.${Orto.doc.id}.${Orto.pack.id}`); await bea.tap(bea.button('Entra')); await inside(bea, 'Orto'); await expect.poll(async () => (await bea.thing('foto di Orto'))?.in).toBe('Orto'); await bea.settle()
  expect(await windows(bea)).toEqual([]); expect(await lacking(bea, 'asks')).toEqual([]); expect(await lacking(bea, 'lost')).toEqual([]); await shot(bea, 'bea', info)
})
