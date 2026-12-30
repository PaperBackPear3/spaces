// One browser, two accounts. What is of one must never reach the other: both Drives are looked at byte by byte, and the device word by word.
import { mkdir } from 'node:fs/promises'
import { ANNAS, BEAS, ORTO, SYNCED, TANA, account, alone, arrives, back, beaHas, docs, drive as driveOf, drop, ended, everything, join, kept, label, leave, line, lived, names, note, put, reopens, said, second, toast, words, writes } from './device.mjs'
import { openLink } from './people.mjs'
import { doc } from './saved.mjs'
import { connect, expect, hourLater, openSettings, sync, test } from './served.mjs'

/** Anna's things are here and on her Drive, and her permission has ended. With `more` she has also written something that has not left. */
async function annaWasHere(person, baseURL, more = false) {
  const anna = await alone(person, baseURL); await put(anna, lived()); await connect(anna); await sync(anna); await sync(anna); await ended(anna)
  if (more) { await anna.tap(await anna.space('Orto')); await writes(anna, 'basilico'); await anna.tap(anna.page.getByRole('button', { name: /^Esci da/ })) }
  return anna
}
const rounds = async (who, n = 3) => { for (let i = 0; i < n; i++) await sync(who) }
/** Not a byte of one is with the other. */
function apart(drive) { expect(words(drive, 'bea')).not.toMatch(ANNAS); expect(words(drive, 'anna')).not.toMatch(BEAS) }
const UNSAVED = 'Qui ci sono cose non salvate di un altro account.'
const UNKNOWN = 'Qui ci sono cose non salvate, e non so di quale account. Prima di eliminarle puoi scaricarne una copia.'
/** Somebody comes, is looked at, and stays out: also when the same words were already there from the time before. */
async function staysOut(who, drive, user, way = join(who), text = UNSAVED) {
  const asked = () => drive.log.filter((l) => l.includes('/about')).length, n = asked(); who.who.user = user; if (!await who.page.locator('#settings').isVisible()) await openSettings(who); await who.tap(way)
  await expect.poll(asked).toBe(n + 1); await expect.poll(() => who.page.evaluate(() => localStorage.getItem('spaces.drive.session'))).toBe(null); await expect(said(who)).toHaveText(text)
}

test('one owner: the same account comes back and nothing changes', async ({ person, drive, baseURL }) => {
  const anna = await annaWasHere(person, baseURL, true), was = await docs(anna.page); expect(await label(anna.page)).toBe('drive:p-anna')
  let opened = 0; anna.page.on('load', () => { opened++ }); await arrives(anna, 'anna'); await expect(line(anna)).toHaveText(SYNCED); await rounds(anna)
  expect(opened, 'the page is not opened again').toBe(0); expect(Object.keys(await docs(anna.page)).sort()).toEqual(Object.keys(was).sort()); expect(words(drive, 'anna')).toContain('basilico'); expect(await label(anna.page)).toBe('drive:p-anna')
})

test('one owner: what was never connected becomes of whoever connects', async ({ person, drive, baseURL }) => {
  await beaHas(person, baseURL); const bea = await alone(person, baseURL, 'bea'); await put(bea, [doc('map', { [ORTO]: { type: 'place', x: 300, y: 0, r: 140 } }), doc(ORTO, { [ORTO]: { type: 'space', name: 'Orto', color: '#b4e6d0' }, n1: note(ORTO, 'pomodori') })]); expect(await label(bea.page)).toBe('nobody')
  await arrives(bea, 'bea'); await expect(line(bea)).toHaveText(SYNCED); await rounds(bea); expect(await names(bea.page)).toEqual(['Orto', 'Tana']); expect(words(drive, 'bea')).toContain('pomodori')
  // it says whose, and not who
  const written = await label(bea.page); expect(written).toBe('drive:p-bea'); expect(await everything(bea.page)).not.toContain('bea@')
})

test('one owner: another account finds its own map, and not a byte of the other', async ({ person, drive, baseURL }) => {
  await beaHas(person, baseURL); const anna = await annaWasHere(person, baseURL), hers = driveOf(drive, 'anna'), beas = driveOf(drive, 'bea'), from = drive.log.length
  await reopens(anna, () => arrives(anna, 'bea')); await expect.poll(() => names(anna.page)).toEqual(['Tana']); await rounds(anna)
  await openSettings(anna); await expect(account(anna)).toHaveText('Collegato come bea@example.com'); await expect(line(anna)).toHaveText(SYNCED); await expect(anna.page.getByLabel('Il tuo nome')).toHaveValue('Bea'); await anna.tap(anna.button('Chiudi le impostazioni'))
  expect(driveOf(drive, 'anna')).toEqual(hers); expect(driveOf(drive, 'bea')).toEqual(beas); expect(drive.log.slice(from).filter((l) => !/^GET/.test(l)), 'nothing is even sent').toEqual([]); apart(drive)
  expect(await everything(anna.page)).not.toMatch(ANNAS); expect(await label(anna.page)).toBe('drive:p-bea'); expect(anna.who.windows).toHaveLength(2)
  // what Bea writes from now on is hers, and Anna finds everything as she left it
  await anna.tap(await anna.space('Tana')); await writes(anna, 'carota'); await rounds(anna); expect(words(drive, 'bea')).toContain('carota'); expect(driveOf(drive, 'anna')).toEqual(hers)
  await ended(anna); await reopens(anna, () => arrives(anna, 'anna')); await expect.poll(() => names(anna.page)).toEqual(['Orto', 'Viaggi']); await rounds(anna); apart(drive); expect(await everything(anna.page)).not.toMatch(BEAS)
})

test('one owner: what has not been sent keeps another account out', { tag: '@layout' }, async ({ person, drive, baseURL }, info) => {
  await beaHas(person, baseURL); const anna = await annaWasHere(person, baseURL, true), was = await docs(anna.page), hers = driveOf(drive, 'anna'), beas = driveOf(drive, 'bea'), from = drive.log.length
  await staysOut(anna, drive, 'bea'); for (const b of [back(anna), drop(anna)]) { await expect(b).toBeVisible(); const x = await b.boundingBox(); expect(x.height).toBeGreaterThanOrEqual(44); expect(x.x).toBeGreaterThanOrEqual(0); expect(x.x + x.width).toBeLessThanOrEqual(anna.page.viewportSize().width) }
  await expect(join(anna)).toHaveCount(0); await expect(account(anna)).toBeHidden(); await mkdir(info.outputDir, { recursive: true }); await anna.page.screenshot({ path: info.outputPath('unsaved.png') })
  await rounds(anna); expect(await docs(anna.page)).toEqual(was); expect(driveOf(drive, 'anna')).toEqual(hers); expect(driveOf(drive, 'bea')).toEqual(beas)
  expect(drive.log.slice(from).filter((l) => !/^GET \/drive\/v3\/about/.test(l)), 'only who it is').toEqual([]); expect(JSON.stringify(await anna.page.evaluate(() => ({ ...localStorage }))), 'the permission of who stays out does not stay').not.toContain('ya29')
  // trying again changes nothing
  await staysOut(anna, drive, 'bea', back(anna)); expect(await docs(anna.page)).toEqual(was); expect(driveOf(drive, 'bea')).toEqual(beas)
  // also after closing and opening; then the one of before goes back in, and what was waiting leaves
  await anna.page.reload(); await anna.settle(); expect(await docs(anna.page)).toEqual(was); await staysOut(anna, drive, 'bea')
  anna.who.user = 'anna'; await anna.tap(back(anna)); await expect(line(anna)).toHaveText(SYNCED); await expect(said(anna)).toBeHidden(); await expect(account(anna)).toContainText('anna@'); await rounds(anna)
  expect(words(drive, 'anna')).toContain('basilico'); expect(driveOf(drive, 'bea')).toEqual(beas); apart(drive); expect(anna.who.windows.slice(-3)).toEqual(['token, which account', 'token, which account', 'token, which account'])
})

test('one owner: deleting them wants two taps, and then the other account can come in', async ({ person, drive, baseURL }) => {
  await beaHas(person, baseURL); const anna = await annaWasHere(person, baseURL, true), hers = driveOf(drive, 'anna'); await staysOut(anna, drive, 'bea')
  await anna.twice(drop(anna)); const again = anna.button('Tocca ancora per eliminarle'); await expect(again).toBeVisible(); expect((await kept(anna.page)).docs).toHaveLength(3); await anna.page.waitForTimeout(650)
  await reopens(anna, () => anna.tap(again)); expect(await everything(anna.page)).not.toMatch(ANNAS); expect(await label(anna.page)).toBe('nobody')
  await arrives(anna, 'bea'); await expect(line(anna)).toHaveText(SYNCED); await rounds(anna); expect(await names(anna.page)).toEqual(['Tana']); expect(driveOf(drive, 'anna')).toEqual(hers); apart(drive)
})

test('one owner: while nobody can tell who it is nothing is sent', async ({ person, drive, baseURL }) => {
  await beaHas(person, baseURL); const anna = await annaWasHere(person, baseURL), was = await docs(anna.page), hers = driveOf(drive, 'anna'), beas = driveOf(drive, 'bea'), about = 'https://www.googleapis.com/drive/v3/about**'
  let how; await anna.page.route(about, (r) => (how ? how(r) : r.fallback()))
  for (const no of [(r) => r.abort(), (r) => r.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, body: '{}' }), (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { user: {} } })]) {
    how = no; const from = drive.log.length; await arrives(anna, 'bea'); await anna.page.waitForTimeout(400); void rounds(anna, 1).catch(() => {}); await anna.page.waitForTimeout(400)
    expect(drive.log.slice(from)).toEqual([]); expect(await docs(anna.page)).toEqual(was); await ended(anna)
  }
  // it can be told again, and it is Bea
  await arrives(anna, 'bea'); await expect(line(anna)).toContainText('Non ancora sincronizzato'); how = undefined
  await reopens(anna, async () => { void sync(anna).catch(() => {}) }); await expect.poll(() => names(anna.page)).toEqual(['Tana']); expect(driveOf(drive, 'anna')).toEqual(hers); expect(driveOf(drive, 'bea')).toEqual(beas)
})

/** Carla has a space, and lets Bea in. */
async function carlaInvites(person, drive, baseURL) {
  const carla = await alone(person, baseURL, 'carla'), id = 'ef12cd34ef56a7b8c9d0'
  await put(carla, [doc('map', { [id]: { type: 'place', x: 0, y: 0, r: 140 } }), doc(id, { [id]: { type: 'space', name: 'Gita', color: '#ffe08a' }, g: note(id, 'zaino') })]); await connect(carla); await carla.tap(await carla.space('Gita')); const hash = await openLink(carla)
  for (const f of drive.files.values()) if (f.owner === 'carla') { f.shared.delete('anyone'); if (f.mimeType.includes('folder')) drive.share(f.id, 'bea') }
  return hash.replace('#look=', '#invite=')
}
test('one owner: the same with an invite, which is still there afterwards', async ({ person, drive, baseURL }) => {
  test.setTimeout(60_000)
  await beaHas(person, baseURL); const hash = await carlaInvites(person, drive, baseURL)
  for (const more of [false, true]) {
    const anna = await annaWasHere(person, baseURL, more), hers = driveOf(drive, 'anna'); anna.who.user = 'bea'; await anna.page.goto(`/${hash}`); await anna.page.reload(); await anna.settle()
    if (!more) await reopens(anna, () => anna.tap(anna.button('Entra')))
    else {
      await anna.tap(anna.button('Entra')); await expect(said(anna)).toHaveText(UNSAVED); expect(Object.keys(await docs(anna.page))).not.toContain('ef12cd34ef56a7b8c9d0'); expect(driveOf(drive, 'anna')).toEqual(hers)
      await anna.tap(drop(anna)); await anna.page.waitForTimeout(650); await reopens(anna, () => anna.tap(anna.button('Tocca ancora per eliminarle')))
    }
    // the page was opened again, and there is still somewhere to go
    await expect(toast(anna)).toContainText('Entra'); await anna.tap(anna.button('Entra')); await expect.poll(async () => (await anna.state()).here).toBe('Gita'); await rounds(anna)
    expect(await names(anna.page)).toEqual(['Gita', 'Tana']); expect(driveOf(drive, 'anna')).toEqual(hers); apart(drive); expect((await kept(anna.page)).tab).toEqual([]); expect(await everything(anna.page)).not.toMatch(ANNAS)
    // for the next round, on another device
    for (const f of drive.files.values()) if (f.owner === 'anna') drive.files.delete(f.id)
  }
})

test('one owner: looking for a shared space, only once it is known who looks', async ({ person, drive, baseURL }) => {
  test.setTimeout(60_000); await beaHas(person, baseURL); await carlaInvites(person, drive, baseURL); const windows = (who) => who.page.evaluate(() => window.__windows ?? [])
  const find = async (who) => { if (!await who.page.locator('#settings').isVisible()) await openSettings(who); const b = who.page.locator('#settings').getByRole('button', { name: 'Entra in uno spazio condiviso' }); await b.evaluate((el) => el.scrollIntoView({ block: 'center' })); await who.settle(); return b }
  for (const more of [true, false]) {
    const anna = await annaWasHere(person, baseURL, more), was = await docs(anna.page), hers = driveOf(drive, 'anna'), beas = driveOf(drive, 'bea')
    if (more) { await staysOut(anna, drive, 'bea', await find(anna)); expect(await windows(anna)).toEqual([]); expect(await docs(anna.page)).toEqual(was) }
    else {
      anna.who.user = 'bea'; const b = await find(anna); await reopens(anna, () => anna.tap(b)); await expect.poll(() => names(anna.page)).toEqual(['Tana']); expect(await windows(anna)).toEqual([]); expect(await everything(anna.page)).not.toMatch(ANNAS)
      await anna.tap(await find(anna)); await expect.poll(async () => (await anna.state()).here).toBe('Gita'); await rounds(anna); expect(await names(anna.page)).toEqual(['Gita', 'Tana'])
    }
    expect(driveOf(drive, 'anna')).toEqual(hers); if (more) expect(driveOf(drive, 'bea')).toEqual(beas); apart(drive); for (const f of drive.files.values()) if (f.owner === 'anna') drive.files.delete(f.id)
  }
})

test('one owner: also through the page of the storage and back', async ({ person, drive, baseURL }) => {
  await beaHas(person, baseURL); const hash = await carlaInvites(person, drive, baseURL), anna = await annaWasHere(person, baseURL), hers = driveOf(drive, 'anna'); anna.who.user = 'bea'
  // as on an iPhone: Google's page answers in the address
  await anna.page.addInitScript(() => Object.defineProperty(navigator, 'userAgent', { get: () => 'iPhone' }))
  await anna.page.route('https://accounts.google.com/o/oauth2/**', async (r) => {
    const q = new URL(r.request().url()).searchParams, t = drive.token('bea'); for (const id of q.get('file_ids').split(',')) drive.grant(id, 'bea')
    await r.fulfill({ status: 302, headers: { location: `${q.get('redirect_uri')}#${new URLSearchParams({ state: q.get('state'), access_token: t.value, expires_in: String(t.seconds), scope: q.get('scope'), token_type: 'Bearer' })}` } })
  })
  await anna.page.goto(`/${hash}`); await anna.page.reload(); await anna.settle(); await anna.tap(anna.button('Entra'))
  await expect.poll(() => label(anna.page).catch(() => ''), { timeout: 10_000 }).toBe('drive:p-bea'); await anna.settle(); await anna.tap(anna.button('Entra')); await expect.poll(async () => (await anna.state()).here).toBe('Gita'); await rounds(anna)
  expect(await names(anna.page)).toEqual(['Gita', 'Tana']); expect(driveOf(drive, 'anna')).toEqual(hers); apart(drive); expect(await everything(anna.page)).not.toMatch(ANNAS)
})

test('one owner: also coming back by itself', async ({ person, drive, baseURL }) => {
  await beaHas(person, baseURL)
  for (const more of [false, true]) {
    // with our server, who has signed in once comes back without a window
    const anna = await person('anna'); await put(anna, lived()); await connect(anna); await rounds(anna); await anna.page.evaluate(() => new Promise((ok) => { const r = indexedDB.deleteDatabase('spaces-drive'); r.onsuccess = r.onblocked = () => ok() })); await hourLater(anna); await anna.page.reload(); await anna.settle()
    if (more) { await anna.tap(await anna.space('Orto')); await writes(anna, 'basilico') }
    // Bea signs in, and the page is closed before anybody could tell who it was
    const about = 'https://www.googleapis.com/drive/v3/about**', was = await docs(anna.page), hers = driveOf(drive, 'anna'); let quiet = true; await anna.page.route(about, (r) => (quiet ? undefined : r.fallback())); await arrives(anna, 'bea'); await expect.poll(() => anna.page.evaluate(() => !!localStorage.getItem('spaces.drive.session'))).toBe(true)
    await hourLater(anna); await anna.page.reload(); await anna.settle(); expect(await docs(anna.page)).toEqual(was)
    quiet = false; const windows = anna.who.windows.length
    if (more) { await anna.page.reload(); await anna.settle(); await expect(said(anna)).toHaveText(UNSAVED); expect(await docs(anna.page)).toEqual(was) } else { await anna.page.reload(); await expect.poll(() => label(anna.page).catch(() => '')).toBe('drive:p-bea'); await anna.settle(); await expect.poll(() => names(anna.page)).toEqual(['Tana']); expect(await everything(anna.page)).not.toMatch(ANNAS) }
    expect(anna.who.windows.length, 'nobody has tapped').toBe(windows); expect(driveOf(drive, 'anna')).toEqual(hers); apart(drive); for (const f of drive.files.values()) if (f.owner === 'anna') drive.files.delete(f.id)
  }
})

test('one owner: what is being written when another account arrives is not lost', async ({ person, drive, baseURL }) => {
  const anna = await annaWasHere(person, baseURL), t = drive.token('bea'), hers = driveOf(drive, 'anna')
  // Bea's permission is here, and it is still being asked whose it is while Anna writes
  let go; await anna.page.route('https://www.googleapis.com/drive/v3/about**', (r) => { go = () => r.fallback() }); await anna.page.evaluate(([v, now]) => localStorage.setItem('spaces.drive.session', JSON.stringify([v, now + 3_600_000])), [t.value, Date.now()])
  await anna.page.reload(); await anna.settle(); await expect.poll(() => !!go).toBe(true)
  // in the dump: it is kept only when one is done, so until then nothing on the device has changed
  await anna.tap(anna.button('Apri il dump')); await anna.tap(anna.page.getByLabel('Scrivi nel dump')); await anna.page.keyboard.type('basilico'); expect(JSON.stringify(await docs(anna.page))).not.toContain('basilico')
  go(); await expect(toast(anna)).toContainText(UNSAVED); await expect(anna.page.locator('#settings')).toBeHidden(); await expect.poll(async () => JSON.stringify(await docs(anna.page))).toContain('basilico'); expect(driveOf(drive, 'anna')).toEqual(hers); expect(driveOf(drive, 'bea')).toEqual([])
  await anna.tap(toast(anna).getByRole('button')); await expect(back(anna)).toBeVisible()
})

test('one owner: two tabs, one with each account', async ({ person, drive, baseURL }) => {
  await beaHas(person, baseURL); const anna = await alone(person, baseURL); await put(anna, lived()); await connect(anna); await rounds(anna)
  // hers is still connected here; the other tab has no permission, and Bea signs in there
  await anna.page.evaluate(() => localStorage.removeItem('spaces.drive.session')); const other = await second(anna), beas = driveOf(drive, 'bea')
  let stop = true; await anna.page.route('https://www.googleapis.com/upload/**', (r) => (stop ? r.abort() : r.fallback()))
  await anna.tap(await anna.space('Orto')); await writes(anna, 'basilico'); anna.who.user = 'bea'
  await other.locator('#me').click(); await other.getByRole('button', { name: 'Collega Google Drive' }).click(); await expect(other.locator('#leavingText')).toHaveText(UNSAVED); expect(driveOf(drive, 'bea')).toEqual(beas); expect(words(drive, 'anna')).not.toContain('basilico')
  // Anna goes on in her tab, and then there is nothing of hers left to lose
  stop = false; await rounds(anna); await expect.poll(() => words(drive, 'anna')).toContain('basilico'); const hers = driveOf(drive, 'anna')
  await Promise.all([anna.page.waitForEvent('load'), other.waitForEvent('load'), other.getByRole('button', { name: 'Rientra con l’account di prima' }).click()]); await anna.settle(); await expect.poll(() => names(other)).toEqual(['Tana']); await expect.poll(() => names(anna.page)).toEqual(['Tana'])
  for (const page of [anna.page, other]) { await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); return window.spaces.flush() }); expect(await everything(page)).not.toMatch(ANNAS) }
  expect(driveOf(drive, 'anna')).toEqual(hers); expect(driveOf(drive, 'bea')).toEqual(beas); apart(drive)
})

test('one owner: a tab that was left behind neither writes nor reads here', async ({ person, drive, baseURL }) => {
  await beaHas(person, baseURL); const anna = await alone(person, baseURL); await anna.page.addInitScript(() => {
    // it hears nothing from the others, and does not see that this device has another name: as one that was asleep
    if (sessionStorage.getItem('deaf')) { Object.defineProperty(BroadcastChannel.prototype, 'onmessage', { set() {} }); const get = Storage.prototype.getItem; let mine; Storage.prototype.getItem = function (k) { const v = get.call(this, k); return k === 'spaces.device' ? (mine ??= v) : v } }
  })
  await put(anna, lived()); await connect(anna); await rounds(anna); await anna.page.evaluate(() => sessionStorage.setItem('deaf', '1')); await anna.page.reload(); await anna.settle(); await anna.tap(await anna.space('Orto')); await rounds(anna)
  const other = await anna.page.context().newPage(); await other.goto('/'); await other.waitForFunction(() => window.spaces && !window.spaces.state().moving); await other.locator('#me').click(); await Promise.all([other.waitForEvent('load'), other.getByRole('button', { name: 'Esci dall’account' }).click()]); await other.waitForFunction(() => window.spaces)
  anna.who.user = 'bea'; await other.locator('#me').click(); await other.getByRole('button', { name: 'Collega Google Drive' }).click(); await expect(other.locator('#sync')).toHaveText(SYNCED); const now = await docs(other), beas = driveOf(drive, 'bea')
  // Anna's tab still has her things in memory, and finds Bea's permission here
  await writes(anna, 'basilico', false); await anna.page.evaluate(() => window.spaces.flush()); await rounds(anna); await anna.page.waitForTimeout(400)
  expect(await docs(other)).toEqual(now); expect((await kept(other)).files).toEqual([]); expect(driveOf(drive, 'bea')).toEqual(beas); expect(words(drive, 'anna')).not.toMatch(BEAS)
  await anna.page.close(); await other.reload(); await other.waitForFunction(() => window.spaces && !window.spaces.state().moving); await expect.poll(() => names(other)).toEqual(['Tana']); expect(await everything(other)).not.toMatch(ANNAS)
})

test('one owner: a space that both really have stays as it is', async ({ person, drive, baseURL }) => {
  const anna = await alone(person, baseURL); await put(anna, lived()); await connect(anna); await anna.tap(await anna.space('Orto')); const hash = await openLink(anna); await rounds(anna)
  for (const f of drive.files.values()) { f.shared.delete('anyone'); if (f.mimeType.includes('folder')) drive.share(f.id, 'bea') }
  const bea = await alone(person, baseURL, 'bea', hash.replace('#look=', '#invite=')); await bea.tap(bea.button('Entra')); await expect.poll(async () => (await bea.state()).here).toBe('Orto'); await writes(bea, 'zappa'); await rounds(bea); await bea.page.close()
  await rounds(anna); expect(words(drive, 'anna')).toContain('zappa'); await rounds(anna); await ended(anna); const hers = driveOf(drive, 'anna'), beas = driveOf(drive, 'bea')
  await reopens(anna, () => arrives(anna, 'bea')); await expect.poll(() => names(anna.page)).toEqual(['Orto']); await rounds(anna); expect(driveOf(drive, 'anna')).toEqual(hers); expect(driveOf(drive, 'bea')).toEqual(beas)
  expect(words(drive, 'bea'), 'it is not a second one').not.toContain('pomodori'); const here = JSON.stringify(await docs(anna.page)); expect(here).toContain('pomodori'); expect(here).not.toMatch(/Viaggi|Lisbona|comprare i semi/)
  // something written there and not sent is of Anna, even in a space they share
  await ended(anna); await reopens(anna, () => arrives(anna, 'anna')); await expect.poll(() => names(anna.page)).toEqual(['Orto', 'Viaggi']); await rounds(anna); await ended(anna); await anna.tap(await anna.space('Orto')); await writes(anna, 'basilico'); await staysOut(anna, drive, 'bea'); expect(words(drive, 'anna')).not.toContain('basilico')
})

/** As 0.7.0 leaves it when one signs out: everything is still here, and nothing says whose. */
async function signedOutOf070(who) { await label(who.page, null); await who.page.evaluate(() => { localStorage.removeItem('spaces.far'); localStorage.removeItem('spaces.drive.session'); localStorage.setItem('spaces.drive.choose', '1') }) }
test('one owner: a device left by 0.7.0 knows its own person, and no other', async ({ person, drive, baseURL }) => {
  test.setTimeout(60_000); await beaHas(person, baseURL)
  // Bea first: everything had been sent
  const anna = await annaWasHere(person, baseURL), hers = driveOf(drive, 'anna'), beas = driveOf(drive, 'bea'); await signedOutOf070(anna); await anna.page.reload(); await anna.settle(); expect(await label(anna.page)).toBe('somebody')
  await reopens(anna, () => arrives(anna, 'bea')); await expect.poll(() => names(anna.page)).toEqual(['Tana']); await rounds(anna); expect(driveOf(drive, 'anna')).toEqual(hers); expect(driveOf(drive, 'bea')).toEqual(beas); expect(await everything(anna.page)).not.toMatch(ANNAS)
  // with something written after signing out: Bea stays out, Anna comes back without noticing anything
  await ended(anna); await reopens(anna, () => arrives(anna, 'anna')); await expect.poll(() => names(anna.page)).toEqual(['Orto', 'Viaggi']); await rounds(anna); await signedOutOf070(anna); await anna.page.reload(); await anna.settle(); await anna.tap(await anna.space('Orto')); await writes(anna, 'basilico')
  await staysOut(anna, drive, 'bea'); expect(driveOf(drive, 'bea')).toEqual(beas)
  let opened = 0; anna.page.on('load', () => { opened++ }); anna.who.user = 'anna'; await anna.tap(back(anna)); await expect(line(anna)).toHaveText(SYNCED); await rounds(anna); expect(opened).toBe(0); expect(words(drive, 'anna')).toContain('basilico'); expect(await label(anna.page)).toBe('drive:p-anna'); apart(drive)
  // even when all that is left to say so is that somebody had signed out, or that a storage was connected
  for (const sign of ['spaces.drive.choose', 'spaces.far']) {
    const old = await alone(person, baseURL, 'bea'); await put(old, lived()); await label(old.page, null); await old.page.evaluate((k) => localStorage.setItem(k, k.endsWith('far') ? 'drive' : '1'), sign); await old.page.reload(); await old.settle(); expect(await label(old.page)).toBe('somebody')
    await staysOut(old, drive, 'bea', join(old), UNKNOWN); expect(driveOf(drive, 'bea')).toEqual(beas); await old.page.close()
  }
  // one still connected goes on, and it is written down at the first look
  await label(anna.page, null); await anna.page.reload(); await anna.settle(); await expect.poll(() => label(anna.page)).toBe('drive:p-anna'); expect(await names(anna.page)).toEqual(['Orto', 'Viaggi'])
})

test('one owner: where two accounts were already mixed nobody is let in without a choice', async ({ person, drive, baseURL }) => {
  await beaHas(person, baseURL); const anna = await annaWasHere(person, baseURL)
  await put(anna, [doc('map', { ...Object.fromEntries(Object.entries((await docs(anna.page)).map).map(([id, o]) => [id, Object.fromEntries(Object.entries(o).map(([k, [v]]) => [k, v]))])), at_altro: { type: 'at', doc: 'map', kind: 'doc', by: 'p-bea' } })]); await anna.tap(await anna.space('Orto')); await writes(anna, 'basilico')
  await signedOutOf070(anna); await anna.page.reload(); await anna.settle(); const was = await docs(anna.page), hers = driveOf(drive, 'anna'), beas = driveOf(drive, 'bea')
  for (const user of ['bea', 'anna']) { await staysOut(anna, drive, user, join(anna), UNKNOWN); await expect(back(anna)).toHaveCount(0); expect(await docs(anna.page)).toEqual(was); expect(driveOf(drive, 'anna')).toEqual(hers); expect(driveOf(drive, 'bea')).toEqual(beas) }
  // nothing is lost by who wants it: a copy, and then it can be put back
  const [copy] = await Promise.all([anna.page.waitForEvent('download'), anna.tap(anna.button('Scarica una copia'))]), path = await copy.path()
  await anna.tap(drop(anna)); await anna.page.waitForTimeout(650); await reopens(anna, () => anna.tap(anna.button('Tocca ancora per eliminarle'))); await arrives(anna, 'anna'); await expect(line(anna)).toHaveText(SYNCED)
  const [chooser] = await Promise.all([anna.page.waitForEvent('filechooser'), anna.tap(anna.button('Riprendi una copia'))]); await chooser.setFiles(path); await expect(toast(anna)).toContainText('Copia ripresa'); await rounds(anna); expect(words(drive, 'anna')).toContain('basilico'); expect(driveOf(drive, 'bea')).toEqual(beas)
})

test('one owner: closed halfway, it ends at the next opening', async ({ person, drive, baseURL }) => {
  await beaHas(person, baseURL); const anna = await annaWasHere(person, baseURL), hers = driveOf(drive, 'anna'), t = drive.token('bea')
  // the documents have gone, the names of Anna's spaces are still in the notes, and Bea's permission is here
  await anna.page.goto('/licenze-che-non-ci-sono'); await label(anna.page, { text: 'half drive:p-bea', turn: 1 })
  await anna.page.evaluate(([v, now]) => new Promise((ok) => { localStorage.setItem('spaces.drive.session', JSON.stringify([v, now + 3_600_000])); const r = indexedDB.open('spaces'); r.onsuccess = () => { const db = r.result, t = db.transaction('docs', 'readwrite'); t.objectStore('docs').clear(); t.oncomplete = () => { db.close(); ok() } } }), [t.value, Date.now()])
  expect(await everything(anna.page)).toMatch(/Orto/); await anna.page.goto('/'); await anna.settle(); await expect.poll(() => names(anna.page)).toEqual(['Tana']); await rounds(anna)
  const now = await everything(anna.page); expect(now).not.toMatch(ANNAS); expect(now).not.toContain(`known.${ORTO}`); expect(await label(anna.page)).toBe('drive:p-bea'); expect(driveOf(drive, 'anna')).toEqual(hers); apart(drive)
})

test('one owner: a permission that ends by itself empties nothing', async ({ person, drive, baseURL }) => {
  const anna = await alone(person, baseURL); await put(anna, lived()); await connect(anna); await rounds(anna); const was = await docs(anna.page), hers = driveOf(drive, 'anna')
  drive.refuse(/^GET/, 401, 'authError'); await sync(anna); await ended(anna); await rounds(anna); expect(await docs(anna.page)).toEqual(was); expect(await label(anna.page)).toBe('drive:p-anna'); expect(driveOf(drive, 'anna')).toEqual(hers); expect(await names(anna.page)).toEqual(['Orto', 'Viaggi'])
  await openSettings(anna); await expect(line(anna)).toContainText('Sincronizzazione ferma'); expect(TANA).toBeTruthy(); expect(leave).toBeTruthy()
})
