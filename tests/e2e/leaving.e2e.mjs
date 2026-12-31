// Signing out, which leaves the device clean. The storage is the fake one: what must never change over there is looked at byte by byte.
import { mkdir } from 'node:fs/promises'
import { ANNAS, ORTO, SYNCED, account, alone, arrives, closes, docs, drive as driveOf, ended, everything, file, join, kept, label, leave, line, lived, lose, out, put, reopens, said, second, words, writes } from './device.mjs'
import { openLink } from './people.mjs'
import { connect, expect, hourLater, openSettings, sync, test } from './served.mjs'

const both = (drive) => [...driveOf(drive, 'anna'), ...driveOf(drive, 'bea')]
const shape = async (who) => { const s = await who.state(); return { look: s.look, spaces: s.spaces.map((k) => [k.path, k.look, k.shared, k.colAll]).sort(), items: s.items.map((i) => `${i.in}/${i.type}/${i.text}`).sort(), pins: s.pins.map((p) => p.name), dump: s.dump } }

const noNetwork = (who) => who.page.route('https://www.googleapis.com/**', (r) => r.abort()), network = (who) => who.page.unroute('https://www.googleapis.com/**')

test('leaving: the way out is under the account, whole, also when its permission has ended', { tag: '@layout' }, async ({ person, server, baseURL }, info) => {
  const anna = await alone(person, baseURL); await put(anna, lived()); await openSettings(anna); await expect(out(anna)).toHaveCount(0)
  await arrives(anna, 'anna'); await expect(line(anna)).toHaveText(SYNCED); await expect(account(anna)).toHaveText('Collegato come anna@example.com')
  // where one looks for it, and big enough for a finger
  const a = await account(anna).boundingBox(), b = await out(anna).boundingBox(); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(anna.page.viewportSize().width); expect(b.height).toBeGreaterThanOrEqual(44); expect(b.y - a.y - a.height).toBeLessThan(80)
  await expect(out(anna)).toHaveAccessibleDescription('Collegato come anna@example.com'); await expect(said(anna)).toBeHidden()
  await mkdir(info.outputDir, { recursive: true }); await anna.page.screenshot({ path: info.outputPath('settings.png') })
  await sync(anna); await ended(anna); await openSettings(anna); await expect(line(anna)).toContainText('Sincronizzazione ferma'); await expect(out(anna)).toBeVisible(); expect(server.asked).toEqual([])
})

test('leaving: one tap, and it is like the first time; signing in brings everything back', async ({ person, drive, baseURL }) => {
  test.setTimeout(90_000)
  const anna = await alone(person, baseURL), first = await kept(anna.page); await put(anna, lived()); await connect(anna)
  await anna.tap(await anna.space('Orto')); await file(anna, 'mare.png', await anna.page.screenshot()); await expect.poll(async () => (await anna.thing('mare.png'))?.in).toBe('Orto')
  await file(anna, 'film.zip', Buffer.alloc(11 * 1024 * 1024, 7)); await expect.poll(async () => (await anna.thing('film.zip'))?.in, { timeout: 15_000 }).toBe('Orto')
  const hash = await openLink(anna); await sync(anna); const folder = [...drive.files.values()].find((f) => f.appProperties.kind === 'folder'); drive.share(folder.id, 'bea')
  const bea = await alone(person, baseURL, 'bea', hash.replace('#look=', '#invite=')); await bea.tap(bea.button('Entra')); await expect.poll(async () => (await bea.state()).here).toBe('Orto')
  await bea.tap(bea.button('Aggiungi')); await bea.tap(bea.button('Scrivi')); await bea.page.keyboard.type('porto io la zappa'); await bea.page.getByLabel('Testo della nota').blur(); await sync(bea)
  await expect(async () => { await sync(anna); expect((await anna.thing('porto io la zappa'))?.in).toBe('Orto') }).toPass({ timeout: 8000 })
  // the dump has a picture as well
  await anna.tap(anna.page.getByRole('button', { name: /^Esci da/ })); await anna.tap(anna.button('Apri il dump')); await file(anna, 'scontrino.png', await anna.page.screenshot()); await expect.poll(async () => (await anna.state()).dump).toBe(2); await anna.tap(anna.button('Chiudi il dump')); await sync(anna); await sync(anna)
  await anna.page.reload(); await anna.settle(); await expect.poll(async () => (await anna.state()).spaces[0]?.shared).toBe(true); await anna.tap(await anna.space('Orto')); await anna.tap(anna.page.getByRole('button', { name: /^Esci da/ })); await anna.tap(await anna.space('Viaggi')); await anna.tap(anna.page.getByRole('button', { name: /^Esci da/ })); await sync(anna)
  const was = await shape(anna), wrote = await docs(anna.page), files = (await kept(anna.page)).files, over = both(drive), pics = [(await anna.thing('mare.png'))?.o.ref]
  expect(was.pins).toEqual(['Viaggi']); expect(was.dump).toBe(2); expect(was.look).not.toBe(was.spaces.find(([p]) => p === 'Viaggi')[1]); expect(files.length).toBeGreaterThan(1)

  await openSettings(anna); const from = drive.log.length; anna.count = 0; await leave(anna); anna.within(1)
  expect(both(drive), 'over there nothing has changed').toEqual(over); expect(drive.log.slice(from).filter((l) => /^(DELETE|PATCH|POST|PUT)/.test(l))).toEqual([])
  const now = await kept(anna.page); expect(now.docs).toEqual([]); expect(now.files).toEqual([]); expect(now.tab).toEqual([])
  expect(now.notes, 'only that somebody has to say who they are').toEqual([...first.notes, 'spaces.drive.choose'].sort())
  const s = await anna.state(); expect([s.spaces, s.items, s.pins, s.dump]).toEqual([[], [], [], 0]); await openSettings(anna); await expect(anna.page.getByLabel('Il tuo nome')).toHaveValue(''); await expect(out(anna)).toHaveCount(0); await expect(anna.page.locator('#connectHint')).toBeVisible(); await anna.tap(anna.button('Chiudi le impostazioni'))

  await connect(anna); expect(anna.who.windows, 'whoever comes next says who they are').toEqual(['token', 'token, which account']); await anna.settle(); await anna.tap(await anna.space('Orto'))
  await expect.poll(async () => (await kept(anna.page)).files, { timeout: 8000 }).toContain(files.find((k) => k.startsWith(ORTO)))
  await anna.tap(anna.page.getByRole('button', { name: /^Esci da/ })); await anna.tap(await anna.space('Viaggi')); await anna.tap(anna.page.getByRole('button', { name: /^Esci da/ })); await sync(anna)
  await expect.poll(() => shape(anna)).toEqual(was); expect(await docs(anna.page)).toEqual(wrote); expect(both(drive).map((f) => [f.id, f.trashed])).toEqual(over.map((f) => [f.id, f.trashed])); expect(pics).toHaveLength(1)
  // the big file still opens where it is, and Bea has noticed nothing
  await anna.tap(await anna.space('Orto')); await expect.poll(async () => (await anna.thing('film.zip'))?.o.big).toBeTruthy(); await sync(bea); expect((await bea.thing('porto io la zappa'))?.in).toBe('Orto'); expect((await bea.space('Orto')).shared).toBe(true)
})

test('leaving: not a word stays anywhere on the device', async ({ person, drive, site }) => {
  // the site with our server, which leaves more: a key and a box
  const anna = await person('anna'); await put(anna, lived()); await connect(anna); await anna.tap(await anna.space('Orto')); await file(anna, 'mare.png', await anna.page.screenshot()); await expect.poll(async () => (await anna.thing('mare.png'))?.in).toBe('Orto')
  await writes(anna, 'basilico'); await anna.tap(anna.page.getByRole('button', { name: /^Esci da/ })); await sync(anna); await sync(anna); await anna.page.evaluate(() => sessionStorage.setItem('spaces.drive.invite', '{"invite":"drive.di-anna"}'))
  const before = await everything(anna.page); for (const w of ['Anna', 'Orto', 'pomodori', 'comprare i semi', 'basilico', 'image/', 'ya29', 'key', 'p-anna', 'drive.di-anna']) expect(before, 'the test sees it when it is there').toContain(w)
  await openSettings(anna); await leave(anna); const after = await everything(anna.page)
  expect(after).not.toMatch(ANNAS); expect(after).not.toMatch(/ya29|key|image\/|drive\.di|known|"spaces\.(far|heads|tiles|poses)"/); expect(await label(anna.page)).toBe('nobody'); expect(words(drive, 'anna')).toContain('basilico'); expect(site).toBeTruthy()
  // nor in what is on screen
  expect(await anna.page.evaluate(() => document.documentElement.outerHTML)).not.toMatch(/Anna|anna@|Orto|Viaggi/)
})

test('leaving: nor in what is kept to open without a network', async ({ person, baseURL }) => {
  const anna = await person('anna', '', { baseURL, serviceWorkers: 'allow' }); await put(anna, lived()); await connect(anna); await anna.page.evaluate(() => navigator.serviceWorker.ready); await expect.poll(() => anna.page.evaluate(async () => (await caches.keys()).length)).toBeGreaterThan(0)
  await anna.page.reload(); await anna.settle(); await sync(anna); await sync(anna); const kept = await anna.page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((q) => q.url)))).flat())
  expect(kept.length).toBeGreaterThan(5); expect(kept.filter((u) => new URL(u).origin !== new URL(baseURL).origin), 'only files of the app').toEqual([])
  await openSettings(anna); await leave(anna); expect(await everything(anna.page)).not.toMatch(ANNAS)
})

test('leaving: what has not left yet stops it, and it says what and why', async ({ person, drive, baseURL }, info) => {
  const anna = await alone(person, baseURL); await put(anna, lived()); await connect(anna); await sync(anna)
  let full = true
  await anna.page.route('https://www.googleapis.com/upload/**', (r) => (full ? r.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' }, json: { error: { code: 403, message: 'full', errors: [{ reason: 'storageQuotaExceeded' }] } } }) : r.fallback()))
  await anna.tap(await anna.space('Orto')); await writes(anna, 'basilico'); await openSettings(anna); const before = await kept(anna.page), over = both(drive); await anna.tap(out(anna))
  await expect(said(anna)).toContainText('Solo su questo dispositivo:\nOrto: non è ancora tutto su Google Drive. Lo spazio su Google Drive è finito', { useInnerText: true }); await expect(said(anna)).not.toContainText('Viaggi'); await expect(lose(anna)).toBeFocused(); await expect(out(anna)).toHaveCount(0)
  await mkdir(info.outputDir, { recursive: true }); await anna.page.screenshot({ path: info.outputPath('lose.png') })
  expect((await kept(anna.page)).docs).toEqual(before.docs); expect(both(drive)).toEqual(over); expect((await anna.thing('basilico')).in).toBe('Orto'); await expect(account(anna)).toContainText('anna@')
  // whoever goes away and comes back starts from the first tap; and now there is room, it sends what was missing and leaves
  await anna.tap(anna.button('Chiudi le impostazioni')); await openSettings(anna); await expect(said(anna)).toBeHidden(); full = false; await leave(anna)
  expect((await kept(anna.page)).docs).toEqual([]); expect(words(drive, 'anna')).toContain('basilico')
})

test('leaving: the second tap leaves all the same, on purpose', async ({ person, drive, baseURL }) => {
  const anna = await alone(person, baseURL); await put(anna, lived()); await connect(anna); await sync(anna); await ended(anna); await anna.tap(await anna.space('Orto')); await writes(anna, 'basilico'); await openSettings(anna); const over = both(drive)
  // two taps by mistake, one right after the other, are one
  await anna.twice(out(anna)); await expect(lose(anna)).toBeVisible(); await expect(said(anna)).toContainText('Orto: non è ancora tutto su Google Drive.'); expect((await kept(anna.page)).docs.length).toBe(3); expect(await lose(anna).evaluate((b) => { const [r, g, bl] = getComputedStyle(b).color.match(/\d+/g).map(Number); return r > g * 1.5 && r > bl * 1.5 }), 'red').toBe(true)
  await anna.page.waitForTimeout(650); await reopens(anna, () => anna.tap(lose(anna))); expect((await kept(anna.page)).docs).toEqual([]); expect(await everything(anna.page)).not.toMatch(ANNAS); expect(both(drive)).toEqual(over); await expect(out(anna)).toHaveCount(0)
})

test('leaving: also without a network', async ({ person, drive, baseURL }) => {
  const anna = await alone(person, baseURL); await put(anna, lived()); await connect(anna); await sync(anna); await sync(anna)
  // everything had arrived: there is nothing to lose
  await noNetwork(anna); await openSettings(anna); await leave(anna); expect((await kept(anna.page)).docs).toEqual([]); await network(anna)
  await connect(anna); await sync(anna); expect(await names(anna)).toEqual(['Orto', 'Viaggi'])
  await anna.tap(await anna.space('Orto')); await noNetwork(anna); await writes(anna, 'basilico'); await openSettings(anna); await anna.tap(out(anna)); await expect(said(anna)).toContainText('Orto: non è ancora tutto su Google Drive.', { timeout: 10_000 })
  await anna.page.waitForTimeout(650); await reopens(anna, () => anna.tap(lose(anna))); expect(await everything(anna.page)).not.toMatch(ANNAS); expect(words(drive, 'anna')).not.toContain('basilico')
})
const names = async (who) => (await who.state()).spaces.map((s) => s.path).sort()

test('leaving: in the middle of sending', async ({ person, drive, baseURL }) => {
  const anna = await alone(person, baseURL); await anna.page.addInitScript(() => { const real = setTimeout; window.setTimeout = (f, ms, ...a) => real(f, ms === 20_000 ? 1_500 : ms, ...a) })
  await put(anna, lived()); await connect(anna); await sync(anna); await anna.tap(await anna.space('Orto'))
  let go; const hold = () => { go = undefined; drive.next(/^PATCH \/upload/, () => new Promise((ok) => { go = ok })) }
  hold(); await writes(anna, 'basilico'); void anna.page.evaluate(() => window.spaces.flush()).catch(() => {}); await expect.poll(() => !!go).toBe(true)
  await openSettings(anna); await anna.tap(out(anna)); await expect(anna.page.locator('#leaving button')).toHaveAttribute('aria-busy', 'true'); expect((await kept(anna.page)).docs.length).toBe(3)
  await reopens(anna, async () => go()); expect((await kept(anna.page)).docs).toEqual([]); expect(words(drive, 'anna'), 'it waits for what is about to arrive').toContain('basilico')
  // and when it never arrives one is not kept here
  await connect(anna); await sync(anna); await anna.tap(await anna.space('Orto')); hold(); await writes(anna, 'prezzemolo'); void anna.page.evaluate(() => window.spaces.flush()).catch(() => {}); await expect.poll(() => !!go).toBe(true)
  await openSettings(anna); await anna.tap(out(anna)); await expect(said(anna)).toContainText('Orto: non è ancora tutto', { timeout: 8_000 }); await anna.page.waitForTimeout(650); await reopens(anna, () => anna.tap(lose(anna))); go()
  await anna.page.waitForTimeout(300); expect((await kept(anna.page)).docs).toEqual([]); expect(await everything(anna.page)).not.toMatch(/prezzemolo|Orto/)
})

test('leaving: the last copy of a space whose link is closed is said', async ({ person, drive, baseURL }) => {
  const anna = await alone(person, baseURL); await put(anna, lived()); await connect(anna); await anna.tap(await anna.space('Orto')); const hash = await openLink(anna); await sync(anna)
  const bea = await alone(person, baseURL, 'bea', hash); await expect.poll(async () => (await bea.state()).here).toBe('Orto'); await connect(bea)
  for (const f of drive.files.values()) f.shared.delete('anyone')
  await openSettings(bea); await bea.tap(out(bea)); await expect(said(bea)).toContainText('Orto: il link è stato disattivato, e questa è l’ultima copia'); expect((await kept(bea.page)).docs).toEqual([ORTO, 'map'])
  // while it is open, it comes back with the map
  for (const f of drive.files.values()) if (f.appProperties.kind === 'folder') drive.share(f.id, 'anyone', 'reader')
  await bea.tap(bea.button('Chiudi le impostazioni')); await openSettings(bea); await leave(bea); await connect(bea); await expect.poll(async () => (await bea.space('Orto'))?.path, { timeout: 20_000 }).toBe('Orto')
  await bea.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await expect.poll(async () => (await kept(bea.page)).docs, { timeout: 20_000 }).toEqual([ORTO, 'map'])
})

test('leaving: a big file on its way stops it', async ({ person, drive, baseURL }) => {
  const anna = await alone(person, baseURL); await put(anna, lived()); await connect(anna); await anna.tap(await anna.space('Orto'))
  let go; drive.next(/^PUT/, () => new Promise((ok) => { go = ok })); await file(anna, 'film.zip', Buffer.alloc(11 * 1024 * 1024)); await expect.poll(() => !!go).toBe(true)
  await openSettings(anna); await anna.tap(out(anna)); await expect(said(anna)).toContainText('film.zip: invio ancora in corso'); await expect(lose(anna)).toBeVisible(); expect((await kept(anna.page)).docs.length).toBe(3)
  go(); await anna.tap(anna.button('Chiudi le impostazioni')); await expect.poll(async () => (await anna.thing('film.zip'))?.in, { timeout: 15_000 }).toBe('Orto')
  // one that is left halfway is not a file over there, and nothing of it is here
  drive.next(/^PUT/, () => new Promise((ok) => { go = ok })); await file(anna, 'altro.zip', Buffer.alloc(11 * 1024 * 1024)); await sync(anna); await openSettings(anna); await anna.tap(out(anna)); await expect(said(anna)).toContainText('altro.zip: invio ancora in corso'); await anna.page.waitForTimeout(650)
  await reopens(anna, () => anna.tap(lose(anna))); go(); expect(await everything(anna.page)).not.toMatch(ANNAS); expect([...drive.files.values()].filter((f) => f.name === 'altro.zip')).toEqual([])
})

test('leaving: the other tabs notice', async ({ person, baseURL }) => {
  const anna = await alone(person, baseURL); await put(anna, lived()); await connect(anna); const other = await second(anna); await other.locator('#me').click(); await expect(other.locator('#account')).toContainText('anna@')
  await other.evaluate(() => sessionStorage.setItem('spaces.drive.invite', 'di Anna'))
  await openSettings(anna); await Promise.all([other.waitForEvent('load'), leave(anna)]); await other.waitForFunction(() => window.spaces)
  await other.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); return window.spaces.flush() }); expect(await other.evaluate(() => window.spaces.state().spaces)).toEqual([])
  const now = await kept(anna.page); expect([now.docs, now.files]).toEqual([[], []]); expect(await everything(other)).not.toMatch(ANNAS)
  await other.locator('#me').click(); await expect(other.locator('#dataText')).toContainText('solo su questo dispositivo'); await expect(other.locator('#account')).toBeHidden(); expect(await join(anna).count()).toBe(0)
})

test('leaving: a tab that was asleep leaves nothing behind when it is closed', async ({ person, baseURL }) => {
  const anna = await alone(person, baseURL); await put(anna, lived()); await connect(anna); await sync(anna)
  const other = await anna.page.context().newPage(); await other.addInitScript(() => Object.defineProperty(BroadcastChannel.prototype, 'onmessage', { set() {} })); await other.goto('/'); await other.waitForFunction(() => window.spaces && !window.spaces.state().moving)
  await openSettings(anna); await leave(anna); await other.evaluate(() => dispatchEvent(new Event('pagehide'))); await other.close()
  expect(await anna.page.evaluate(() => Object.keys(localStorage).filter((k) => /heads|tiles|poses|known/.test(k)))).toEqual([]); expect(await everything(anna.page)).not.toMatch(ANNAS)
})

test('leaving: what another tab was writing is not lost', async ({ person, baseURL }) => {
  const anna = await alone(person, baseURL); await put(anna, lived()); await connect(anna); const other = await second(anna)
  // what is written in the dump is kept only when one is done
  await other.getByRole('button', { name: 'Apri il dump', exact: true }).click(); await other.getByLabel('Scrivi nel dump').click(); await other.keyboard.type('telefonare al vivaio')
  expect(JSON.stringify(await docs(anna.page))).not.toContain('vivaio')
  await openSettings(anna); await leave(anna); expect((await kept(anna.page)).docs).toEqual([])
  await connect(anna); await expect.poll(async () => (await anna.state()).dump).toBe(2); expect(JSON.stringify(await docs(anna.page))).toContain('telefonare al vivaio')
})

test('leaving: closed halfway, it ends at the next opening', async ({ person, drive }) => {
  const anna = await person('anna'); await put(anna, lived()); await connect(anna); await sync(anna); const over = both(drive)
  // the documents have gone, and the page is closed before the rest: names in the notes, the permission, the key
  await closes(anna); await label(anna.page, { text: 'half nobody', turn: 1 })
  await anna.page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('spaces'); r.onsuccess = () => { const db = r.result, t = db.transaction('docs', 'readwrite'); t.objectStore('docs').clear(); t.oncomplete = () => { db.close(); ok() } } }))
  expect(await everything(anna.page)).toMatch(/Orto[^]*key/)
  await anna.page.goto('/'); await anna.settle(); await expect.poll(() => label(anna.page)).toBe('nobody'); const now = await everything(anna.page); expect(now).not.toMatch(ANNAS); expect(now).not.toMatch(/ya29|key|known/)
  await hourLater(anna); await connect(anna); expect(anna.who.windows.at(-1)).toBe('code, which account'); expect(await names(anna)).toEqual(['Orto', 'Viaggi']); expect(both(drive).map((f) => f.bytes.length > 0)).toEqual(over.map((f) => f.bytes.length > 0))
})

test('leaving: who comes next plays and marks as themselves, also coming in without anybody leaving', async ({ person, baseURL }) => {
  test.setTimeout(90_000)
  const who = await alone(person, baseURL), marked = async () => Object.entries((await who.state()).items.find((i) => i.type === 'calendar')?.o ?? {}).filter(([k, v]) => k.startsWith('d_') && v === true).map(([k]) => k.slice(13))
  const mark = async (name) => {
    await who.hold(await who.emptySpot()); await who.tap(who.page.getByLabel('Nome dello spazio')); await who.page.keyboard.type(name); await who.page.keyboard.press('Enter')
    await who.tap(who.button('Aggiungi')); await who.tap(who.button('Calendario'))
    await expect(async () => { const c = (await who.state()).items.find((i) => i.type === 'calendar'); if (!await who.page.locator('#lines').isVisible()) await who.tap({ x: c.x, y: c.y + c.h * 0.12 }); await expect(who.page.locator('#lines')).toBeVisible({ timeout: 500 }) }).toPass({ timeout: 6_000 })
    await who.tap(who.button('Ci sono')); await expect.poll(marked).toHaveLength(1); await who.page.keyboard.press('Escape')
    const [by] = await marked(); await sync(who); await sync(who); return by
  }
  await connect(who); expect(await mark('Uno')).toBe('p-anna')
  await openSettings(who); await leave(who); who.who.user = 'bea'; await connect(who); expect(await mark('Due')).toBe('p-bea')
  await ended(who); await reopens(who, () => arrives(who, 'carlo')); await sync(who); expect(await mark('Tre')).toBe('p-carlo')
})

test('leaving: who marks a day as soon as the page opens is already themselves', async ({ person, baseURL }) => {
  const who = await alone(person, baseURL), calendar = async () => (await who.state()).items.find((i) => i.type === 'calendar'), by = async () => Object.entries((await calendar())?.o ?? {}).filter(([k, v]) => k.startsWith('d_') && v === true).map(([k]) => k.slice(13))
  await connect(who); await who.tap(who.button('Aggiungi')); await who.tap(who.button('Calendario')); await expect.poll(calendar).toBeDefined(); await sync(who); expect(await label(who.page)).toBe('drive:p-anna')
  // a slow device: whose it is, asked after the map is there, takes its time
  await who.page.addInitScript(() => {
    const get = IDBObjectStore.prototype.get; let n = 0
    IDBObjectStore.prototype.get = function (k) {
      const r = get.call(this, k), alone = this.transaction.mode === 'readonly' && this.transaction.objectStoreNames.length === 1
      if (k === '/label' && alone && ++n > 2) Object.defineProperty(r, 'onsuccess', { set(f) { r.addEventListener('success', () => setTimeout(() => { window.__told = (window.__told ?? 0) + 1; f() }, 1500)) } })
      return r
    }
  })
  // with what draws the calendar already here: until then a tap only picks it up
  await who.page.reload(); await who.page.waitForFunction(() => window.spaces?.state().items.some((i) => i.type === 'calendar' && /giorn/.test(i.text))); await who.settle(); const c = await calendar()
  await who.page.mouse.click(c.x, c.y + c.h * 0.12); expect(await who.page.evaluate(() => window.__told ?? 0), 'it is not known yet').toBeLessThan(2); expect(await by()).toEqual([])
  await who.button('Ci sono').click({ timeout: 10_000 })
  await expect.poll(by, { timeout: 10_000 }).toEqual(['p-anna'])
})
