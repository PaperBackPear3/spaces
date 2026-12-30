// What is on a device and what is on each Drive, looked at from outside the app: for what must not stay here, and must not change over there.
import mosaic from '../../src/themes/mosaic.ts'
import notebook from '../../src/themes/notebook.ts'
import { doc } from './saved.mjs'
import { expect, openSettings } from './served.mjs'

export const said = (who) => who.page.locator('#leavingText'), account = (who) => who.page.locator('#account'), line = (who) => who.page.locator('#sync'), toast = (who) => who.page.locator('#toast')
export const out = (who) => who.button('Esci dall’account'), lose = (who) => who.button('Esci e perdi queste cose'), join = (who) => who.button('Collega Google Drive'), back = (who) => who.button('Rientra con l’account di prima'), drop = (who) => who.button('Elimina queste cose')
export const SYNCED = 'Tutto sincronizzato, ora'
/** The published site: there is no server. */
export const alone = (person, baseURL, user = 'anna', hash = '') => person(user, hash, { baseURL })
/** The app is closed, and what it keeps can still be reached: a file of the same site. An address that does not exist would not do, the server answers it with the app. */
export async function closes(who) { await who.page.goto('/licenses.txt'); expect(await who.page.locator('canvas, script').count()).toBe(0) }
/** The page is opened again by itself because of what `f` does. */
export async function reopens(who, f) { await Promise.all([who.page.waitForEvent('load'), f()]); await who.settle() }
export const leave = (who) => reopens(who, () => who.tap(out(who)))
/** The hour is over, and there is no server: whoever comes now has to say who they are. */
export async function ended(who) { await who.page.evaluate(() => localStorage.removeItem('spaces.drive.session')); await who.page.reload(); await who.settle() }
/** Somebody taps to connect, on the browser of `who`. The settings stay open. */
export async function arrives(who, user) { who.who.user = user; if (!await who.page.locator('#settings').isVisible()) await openSettings(who); await who.tap(join(who)) }

/** Everything this app keeps on the device, wherever it is. */
export const kept = (page) => page.evaluate(async () => {
  const all = {}
  for (const s of ['docs', 'files']) all[s] = await new Promise((ok) => { const r = indexedDB.open('spaces'); r.onsuccess = () => { const db = r.result, q = db.transaction(s).objectStore(s).getAllKeys(); q.onsuccess = () => { db.close(); ok(q.result.map(String).filter((k) => k !== '/label').sort()) } } })
  return { ...all, notes: Object.keys(localStorage).sort(), tab: Object.keys(sessionStorage) }
})
export const docs = (page) => page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('spaces'); r.onsuccess = () => { const db = r.result, q = db.transaction('docs').objectStore('docs').getAll(); q.onsuccess = () => { db.close(); ok(Object.fromEntries(q.result.map((s) => [s.doc.id, s.doc.objects]))) } } }))
/** Whose the app thinks they are. `write` puts something else, or nothing, as on a device where it was never written. */
export const label = (page, write) => page.evaluate((write) => new Promise((ok) => {
  const r = indexedDB.open('spaces'); r.onsuccess = () => { const db = r.result, t = db.transaction('files', 'readwrite'), s = t.objectStore('files'), q = s.get('/label'); let was; q.onsuccess = () => { was = q.result?.text; if (write === null) s.delete('/label'); else if (write !== undefined) s.put(write, '/label') }; t.oncomplete = () => { db.close(); ok(was) } }
}), write)
/** Every word on the device: all its databases with what is in the files, both storages, and what is kept to open without a network. */
export const everything = (page) => page.evaluate(async () => {
  const text = async (x) => (x instanceof Blob ? `${x.type} ${await x.text()}` : x instanceof CryptoKey ? 'key' : Array.isArray(x) || (x && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype) ? `{${(await Promise.all(Object.entries(x).map(async ([k, v]) => `${k}:${await text(v)}`))).join()}}` : String(x))
  const all = [JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage }), document.cookie]
  for (const { name } of await indexedDB.databases()) {
    const db = await new Promise((ok) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result) })
    for (const s of db.objectStoreNames) { const o = db.transaction(s).objectStore(s), [k, v] = await Promise.all([o.getAllKeys(), o.getAll()].map((q) => new Promise((ok) => { q.onsuccess = () => ok(q.result) }))); all.push(`${name}/${s}: ${k.join()} ${await text(v)}`) }
    db.close()
  }
  for (const c of await caches.keys()) for (const q of await (await caches.open(c)).keys()) all.push(q.url)
  return all.join('\n')
})

/** One person's Drive, byte by byte: every file, what is in it, whether somebody has thrown it away, who is in. */
export const drive = (all, user) => [...all.files.values()].filter((f) => f.owner === user).map((f) => ({ id: f.id, name: f.name, trashed: f.trashed, rev: f.rev, parents: f.parents, shared: [...f.shared], bytes: Buffer.from(f.content).toString('base64'), labels: Object.entries(f.appProperties).filter(([k]) => !/^h[0-9a-f]{8}$/.test(k)) }))
/** What is written in the files of one person. */
export const words = (all, user) => [...all.files.values()].filter((f) => f.owner === user && !f.trashed).map((f) => `${f.name} ${new TextDecoder().decode(f.content)}`).join('\n')

export async function put(who, l) {
  await who.page.evaluate(async (l) => { const db = await new Promise((ok) => { const r = indexedDB.open('spaces'); r.onsuccess = () => ok(r.result) }), t = db.transaction('docs', 'readwrite'); for (const d of l) t.objectStore('docs').put({ doc: d, v: 1 }, d.id); await new Promise((ok) => { t.oncomplete = ok }); db.close() }, l)
  await who.page.reload(); await who.settle()
}
const place = (x) => ({ type: 'place', x, y: 0, r: 140 })
export const note = (parent, text, more) => ({ type: 'note', parent, x: 0.15, y: 0.2, w: 0.3, z: 5, bg: 1, text, ...more })
export const ORTO = 'ab12cd34ef56a7b8c9d0', VIAGGI = 'ba12cd34ef56a7b8c9d0', TANA = 'cd12cd34ef56a7b8c9d0'
/** Anna's. A map lived in: two looks, one kept at hand, something in the dump. */
export const lived = () => [
  doc('map', { me: { type: 'me', name: 'Anna', color: '#b3def5', theme: notebook }, [ORTO]: place(-170), [VIAGGI]: place(170), [`pin_${VIAGGI}`]: { type: 'pin', doc: VIAGGI, order: 1 }, idea: note('dump', 'comprare i semi') }),
  doc(ORTO, { [ORTO]: { type: 'space', name: 'Orto', color: '#b4e6d0' }, n1: note(ORTO, 'pomodori') }),
  doc(VIAGGI, { [VIAGGI]: { type: 'space', name: 'Viaggi', color: '#ffc4b8', theme: mosaic }, n2: note(VIAGGI, 'Lisbona') }),
]
/** Every word that is only of Anna. */
export const ANNAS = /Anna|anna|Orto|Viaggi|pomodori|Lisbona|comprare i semi|basilico/
/** Not only the letters: the names of the devices are made of numbers and of letters up to f. */
export const BEAS = /\bBea\b|bea@|p-bea|Tana|coniglio|carota/
const beas = () => [doc('map', { me: { type: 'me', name: 'Bea', color: '#ffc4b8' }, [TANA]: place(0) }), doc(TANA, { [TANA]: { type: 'space', name: 'Tana', color: '#ffe08a' }, n3: note(TANA, 'coniglio') })]
/** Bea already has a map, made on a device of her own. */
export async function beaHas(person, baseURL) { const bea = await alone(person, baseURL, 'bea'); await put(bea, beas()); await arrives(bea, 'bea'); await expect(line(bea)).toHaveText(SYNCED); await bea.page.evaluate(() => window.spaces.flush()); await bea.page.close() }
/** And it is on the device. `here`: not when that is what one is looking at. */
export async function writes(who, text, here = true) { await who.tap(who.button('Aggiungi')); await who.tap(who.button('Scrivi')); await who.page.keyboard.type(text); await who.page.getByLabel('Testo della nota').blur(); if (here) await expect.poll(async () => JSON.stringify(await docs(who.page))).toContain(text) }
export const file = (who, name, buffer) => who.page.locator('#file').setInputFiles({ name, mimeType: name.endsWith('png') ? 'image/png' : '', buffer })
/** Another tab of the same browser. */
export async function second(who) { const page = await who.page.context().newPage(); await page.goto('/'); await page.waitForFunction(() => window.spaces && !window.spaces.state().moving); return page }
export const names = async (page) => (await page.evaluate(() => window.spaces.state().spaces.map((s) => s.path))).sort()
