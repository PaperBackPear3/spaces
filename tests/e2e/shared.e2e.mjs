// Two people, two browsers, one fake Drive (tests/unit/fake-drive.ts). It proves our side of the story, not Google's.
import { readFileSync } from 'node:fs'
import { test as base, expect } from '@playwright/test'
import { FakeDrive } from '../unit/fake-drive.ts'
import { Hands } from './hands.mjs'

const SIGN_IN = `google = { accounts: { oauth2: { initTokenClient: (o) => ({ requestAccessToken: async () => o.callback({ ...await __token(), scope: o.scope }) }) } }, picker: null }`
const PICKER = `gapi = { load: (n, o) => o.callback() }
google.picker = { ViewId: {}, DocsViewMode: {}, Feature: {}, Action: { PICKED: 'picked', CANCEL: 'cancel', ERROR: 'error' },
  DocsView: class { setFileIds(ids) { this.ids = ids; return this } setMode() { return this } },
  PickerBuilder: class { constructor() { return new Proxy(this, { get: (t, k, me) => k === 'addView' ? (v) => (t.v = v, me) : k === 'setCallback' ? (f) => (t.f = f, me) : k === 'build' ? () => ({ setVisible: async () => { if (window.__empty) return t.f({ action: 'cancel' }); await __grant(t.v.ids.split(',')); t.f({ action: 'picked' }) } }) : () => me }) } } }`

const test = base.extend({
  drive: async ({}, use) => use(new FakeDrive()),
  person: async ({ browser, drive, baseURL, hasTouch, viewport }, use) => {
    const contexts = [], problems = []
    await use(async (user, hash = '') => {
      const context = await browser.newContext({ hasTouch, viewport, baseURL, serviceWorkers: 'block' }); contexts.push(context)
      await context.exposeFunction('__token', () => { const t = drive.token(user); return { access_token: t.value, expires_in: t.seconds } })
      await context.exposeFunction('__grant', (ids) => ids.forEach((id) => drive.grant(id, user)))
      await context.route('https://accounts.google.com/gsi/client', (r) => r.fulfill({ contentType: 'text/javascript', body: SIGN_IN }))
      await context.route('https://apis.google.com/js/api.js', (r) => r.fulfill({ contentType: 'text/javascript', body: PICKER }))
      await context.route('https://drive.google.com/**', (r) => r.fulfill({ contentType: 'text/html', body: 'Drive' }))
      await context.route('https://www.googleapis.com/**', async (r) => {
        const q = r.request(), b = q.postDataBuffer()
        const a = await drive.fetch(q.url(), { method: q.method(), headers: q.headers(), ...(b && { body: new Blob([b]) }) })
        await r.fulfill({ status: a.status, headers: { ...Object.fromEntries(a.headers), 'access-control-allow-origin': '*', 'access-control-expose-headers': '*' }, body: Buffer.from(await a.arrayBuffer()) })
      })
      // counted, because there must be none: two devices in touch would know each other's address
      await context.addInitScript(() => { const Real = RTCPeerConnection; window.__calls = 0; window.RTCPeerConnection = class extends Real { constructor(c) { super(c); window.__calls++ } } })
      const page = await context.newPage()
      page.on('pageerror', (e) => problems.push(`${user}: ${e.message}`))
      await page.goto('/' + hash)
      const hands = new Hands(page, await context.newCDPSession(page), !!hasTouch)
      await hands.settle()
      return hands
    })
    for (const c of contexts) await c.close()
    expect(problems).toEqual([])
  },
})

/** What the 15 seconds clock does, without waiting. */
const sync = (hands) => hands.page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); return window.spaces.flush() })

test('sharing: invite, come in, and see each other\'s changes', async ({ person, drive }) => {
  test.setTimeout(60_000) // two people, who look at who is there every ten seconds
  const anna = await person('anna')
  await anna.hold(await anna.emptySpot())
  await anna.tap(anna.page.getByLabel('Nome dello spazio')); await anna.page.keyboard.type('Vacanza'); await anna.page.keyboard.press('Enter')
  await anna.page.locator('#file').setInputFiles({ name: 'mare.png', mimeType: 'image/png', buffer: await anna.page.screenshot() })
  await expect.poll(async () => (await anna.thing('mare.png'))?.in).toBe('Vacanza')
  await anna.tap(anna.page.getByRole('button', { name: /^Esci da/ }))
  await anna.tap(anna.button('Profilo e impostazioni')); await anna.tap(anna.button('Collega Google Drive'))
  await expect(anna.page.locator('#dataText')).toContainText('Google Drive'); await sync(anna)
  await anna.tap(anna.button('Chiudi le impostazioni')); await anna.tap(await anna.space('Vacanza'))

  // here: alone, no sign is left
  const signs = () => [...drive.files.values()].flatMap((f) => Object.keys(f.appProperties)).filter((k) => /^h[0-9a-f]{8}/.test(k)), direct = (who) => who.page.evaluate(() => window.__calls)
  expect(signs()).toEqual([])

  await anna.tap(anna.button('Condividi'))
  const [tab] = await Promise.all([anna.page.context().waitForEvent('page'), anna.tap(anna.button('Vedi o togli persone su Drive'))])
  await expect(anna.button('Copia il link')).toBeVisible()
  await tab.waitForURL('https://drive.google.com/**'); await tab.close() // closed while still opening, the browser hangs now and then
  const files = [...drive.files.values()], folder = files.find((f) => f.mimeType.includes('folder')), inside = files.filter((f) => f.parents.includes(folder.id))
  expect(inside.length, 'the document and its pack, nothing else').toBe(2)
  drive.share(folder.id, 'bea') // what Anna does in Drive's own page
  const [json, pack] = [inside.find((f) => f.name.endsWith('.json')), inside.find((f) => f.name.endsWith('.pack'))]

  const bea = await person('bea', `#invite=drive.${json.id}.${pack.id}`)
  expect((await bea.state()).spaces).toEqual([])
  await bea.tap(bea.button('Entra'))
  await expect.poll(async () => (await bea.state()).here).toBe('Vacanza'); bea.within(1)
  await expect.poll(async () => (await bea.thing('mare.png'))?.in).toBe('Vacanza')

  // postcard: who only looks asks nobody. The site is asked once, by who pastes; the other receives title and picture from the space
  const asked = { anna: 0, bea: 0 }
  for (const [name, who] of Object.entries({ anna, bea })) await who.page.route(/youtube\.com|ytimg\.com/, (r) => {
    asked[name]++
    const headers = { 'access-control-allow-origin': '*' }
    return r.request().url().includes('oembed') ? r.fulfill({ headers, json: { title: 'Il mare', thumbnail_url: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg' } }) : r.fulfill({ headers, contentType: 'image/png', body: readFileSync(new URL('../../public/icon-180.png', import.meta.url)) })
  })
  await anna.page.evaluate(() => { const d = new DataTransfer(); d.setData('text/plain', 'https://youtu.be/abcdefghijk'); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true })) })
  await expect.poll(async () => (await anna.thing('Il mare'))?.o.ref).toBeTruthy()
  await sync(anna)
  await expect(async () => { await sync(bea); expect((await bea.thing('Il mare'))?.o.ref).toBeTruthy() }).toPass({ timeout: 6000 })
  expect(asked).toEqual({ anna: 2, bea: 0 })

  await bea.tap(bea.button('Aggiungi')); await bea.tap(bea.button('Scrivi')); await bea.page.keyboard.type('porto io le carte'); await bea.page.getByLabel('Testo della nota').blur()
  await sync(bea)
  await expect(async () => { await sync(anna); expect((await anna.thing('porto io le carte'))?.in).toBe('Vacanza') }).toPass({ timeout: 6000 })
  expect((await anna.space('Vacanza')).shared).toBe(true)

  // here: each sees that the other is there, by name. Their devices never connect: that would tell the internet address
  const here = (who) => who.page.locator('#here')
  await expect(here(bea)).toHaveText('ANNA è qui', { timeout: 15000 }); await expect(here(anna)).toHaveText('BEA è qui', { timeout: 15000 })
  expect(signs().length).toBe(2); expect([await direct(anna), await direct(bea)]).toEqual([0, 0])

  // here: who leaves is gone
  await bea.tap(bea.page.getByRole('button', { name: /^Esci da/ })); await bea.settle()
  await expect(here(bea)).toBeHidden(); await expect(here(anna)).toBeHidden({ timeout: 15000 }); expect(signs().length).toBe(1)
  await bea.hold(await bea.space('Vacanza')); await bea.tap(bea.button('Togli dalla mia mappa')); await sync(bea); await sync(anna)
  expect(await anna.space('Vacanza'), 'leaving does not delete it for the others').toBeDefined()
})

test('sync: the settings tell how it is going', async ({ person }) => {
  const anna = await person('anna'), line = anna.page.locator('#sync')
  await anna.hold(await anna.emptySpot()); await anna.tap(anna.button('Profilo e impostazioni')); await expect(line).toBeHidden()
  await anna.tap(anna.button('Collega Google Drive')); await expect(line).toHaveText('Tutto sincronizzato, ora')

  await anna.page.context().setOffline(true); await expect(line).toContainText('Senza rete')
  await anna.page.context().setOffline(false); await expect(line).toHaveText('Tutto sincronizzato, ora')

  // Drive refuses, then it is well again
  let refusing = true
  await anna.page.route('https://www.googleapis.com/**', (r) => (refusing ? r.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' }, json: { error: { code: 403, message: 'full', errors: [{ reason: 'storageQuotaExceeded' }] } } }) : r.fallback()))
  await anna.page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')) })
  await expect(line).toContainText('Non ancora sincronizzato'); await expect(line).toContainText('Lo spazio su Google Drive è finito')
  refusing = false; await sync(anna); await expect(line).toHaveText('Tutto sincronizzato, ora')
})

const connect = async (who) => { await who.tap(who.button('Profilo e impostazioni')); await who.tap(who.button('Collega Google Drive')); await expect(who.page.locator('#sync')).toHaveText('Tutto sincronizzato, ora') }
const nameOf = (who) => who.page.getByLabel('Il tuo nome')

test('name: it comes from the account', async ({ person }) => {
  const anna = await person('anna'); await connect(anna)
  await expect(nameOf(anna)).toHaveValue('ANNA'); await expect(anna.page.locator('#me span')).toHaveText('A')
})

test('name: the one I wrote stays', async ({ person }) => {
  const anna = await person('anna'); await anna.tap(anna.button('Profilo e impostazioni')); await anna.tap(nameOf(anna)); await anna.page.keyboard.type('Nina'); await anna.page.keyboard.press('Enter')
  await anna.tap(anna.button('Collega Google Drive')); await expect(anna.page.locator('#sync')).toHaveText('Tutto sincronizzato, ora'); await anna.page.waitForTimeout(300); await expect(nameOf(anna)).toHaveValue('Nina')
})

test('name: an address is never taken', async ({ person }) => {
  const nobody = await person('nameless'); await connect(nobody); await nobody.page.waitForTimeout(300); await expect(nameOf(nobody)).toHaveValue('')
})

test('space used: here and on drive, and it follows what is added', async ({ person }) => {
  const anna = await person('anna'), line = anna.page.locator('#used')
  await anna.hold(await anna.emptySpot()); await connect(anna)
  await expect(line).toHaveText(/^Spazio usato qui: .+\s+Su Google Drive: .+$/); const before = await line.textContent()
  await anna.page.locator('#file').setInputFiles({ name: 'appunti.bin', mimeType: 'application/octet-stream', buffer: Buffer.alloc(3_000_000, 7) })
  await expect(async () => { await sync(anna); expect(await line.textContent()).toMatch(/Su Google Drive: 3(,\d)?\s?MB$/) }).toPass({ timeout: 8000 }); expect(await line.textContent()).not.toBe(before)
})

test('space used: unknown is not shown', async ({ person }) => {
  const anna = await person('anna'); await anna.page.evaluate(() => { navigator.storage.estimate = async () => { throw new Error('no') } })
  await anna.tap(anna.button('Profilo e impostazioni')); await anna.page.waitForTimeout(200); await expect(anna.page.locator('#used')).toBeHidden()
})

test('drive hint: shown until connected, gone afterwards', async ({ person }) => {
  const anna = await person('anna'), hint = anna.page.locator('#connectHint')
  await expect(hint).toBeHidden(); await anna.tap(anna.button('Profilo e impostazioni')); await expect(hint).toContainText('Collega Google Drive per avere spazio condiviso')
  await anna.tap(anna.button('Collega Google Drive')); await expect(anna.page.locator('#sync')).toHaveText('Tutto sincronizzato, ora'); await expect(hint).toBeHidden()
})

test('account: the settings tell which one is connected', async ({ person }) => {
  const anna = await person('anna'), line = anna.page.locator('#account')
  await anna.tap(anna.button('Profilo e impostazioni')); await expect(line).toBeHidden()
  await anna.tap(anna.button('Collega Google Drive')); await expect(line).toHaveText(/^Collegato come anna@/)
  // it is for its owner: the others get the name, never the address
  await sync(anna); expect(await anna.page.evaluate(() => indexedDB.databases().then(async (l) => (await Promise.all(l.map(({ name }) => new Promise((ok) => { const r = indexedDB.open(name); r.onsuccess = async () => { const d = r.result, out = []; for (const s of d.objectStoreNames) out.push(await new Promise((k) => { const q = d.transaction(s).objectStore(s).getAll(); q.onsuccess = () => k(JSON.stringify(q.result)) })); d.close(); ok(out.join()) } })))).join()))).not.toContain('anna@')
})

const row = (who, name) => who.page.locator('#yourSpaces li').filter({ hasText: name })
const named = async (who, name) => { await who.hold(await who.emptySpot()); await who.tap(who.page.getByLabel('Nome dello spazio')); await who.page.keyboard.type(name); await who.page.keyboard.press('Enter'); await who.tap(who.page.getByRole('button', { name: /^Esci da/ })) }
/** Anna shares a space of hers. Returns the end of the address Bea receives. */
async function share(anna, drive, name) {
  await anna.tap(await anna.space(name))
  await anna.tap(anna.button('Condividi'))
  const [tab] = await Promise.all([anna.page.context().waitForEvent('page'), anna.tap(anna.button('Vedi o togli persone su Drive'))]); await expect(anna.button('Copia il link')).toBeVisible(); await tab.waitForURL('https://drive.google.com/**'); await tab.close()
  const files = [...drive.files.values()], folder = files.find((f) => f.mimeType.includes('folder')), inside = files.filter((f) => f.parents.includes(folder.id))
  drive.share(folder.id, 'bea')
  return `#invite=drive.${inside.find((f) => f.name.endsWith('.json')).id}.${inside.find((f) => f.name.endsWith('.pack')).id}`
}

test('your spaces: without drive they are only here', async ({ person }) => {
  const anna = await person('anna'); await named(anna, 'Orto'); await anna.tap(anna.button('Profilo e impostazioni'))
  await expect(anna.page.locator('#yourSpaces li')).toHaveCount(2)
  await expect(row(anna, 'La tua mappa')).toContainText('Solo su questo dispositivo'); await expect(row(anna, 'Orto')).toContainText('Solo su questo dispositivo · Solo tuo'); await expect(row(anna, 'Orto').locator('span')).toHaveText(/\d\s?(kB|byte)/)
})

test('your spaces: size, people and sync of each one', async ({ person, drive }) => {
  const anna = await person('anna'); await named(anna, 'Orto'); await anna.tap(await anna.space('Orto'))
  await anna.page.locator('#file').setInputFiles({ name: 'semi.bin', mimeType: 'application/octet-stream', buffer: Buffer.alloc(3_000_000, 7) }); await expect.poll(async () => (await anna.thing('semi.bin'))?.in).toBe('Orto')
  await anna.tap(anna.page.getByRole('button', { name: /^Esci da/ })); await connect(anna); await sync(anna)
  await expect(row(anna, 'Orto')).toContainText('Sincronizzato · Solo tuo'); await expect(row(anna, 'Orto').locator('span')).toHaveText(/^3(,\d)?\s?MB$/); await expect(row(anna, 'La tua mappa')).toContainText('Sincronizzato')
  await anna.tap(anna.button('Chiudi le impostazioni')); await share(anna, drive, 'Orto'); await sync(anna)
  await anna.tap(anna.button('Profilo e impostazioni')); await expect(row(anna, 'Orto')).toContainText('Sincronizzato · Condiviso con BEA')
})

test('your spaces: what has not left yet says so', async ({ person }) => {
  const anna = await person('anna'); await named(anna, 'Orto'); await named(anna, 'Casa'); await connect(anna); await expect(row(anna, 'Orto')).toContainText('Sincronizzato')
  let cut = true; await anna.page.route('https://www.googleapis.com/**', (r) => (cut ? r.abort() : r.fallback()))
  await anna.tap(anna.button('Chiudi le impostazioni')); await anna.tap(await anna.space('Orto')); await anna.tap(anna.button('Aggiungi')); await anna.tap(anna.button('Scrivi')); await anna.page.keyboard.type('semi'); await anna.page.getByLabel('Testo della nota').blur()
  await anna.page.evaluate(() => window.spaces.flush()); await anna.tap(anna.button('Profilo e impostazioni')); await expect(row(anna, 'Orto')).toContainText('Da sincronizzare'); await expect(row(anna, 'Casa')).toContainText('Sincronizzato')
  cut = false; await sync(anna); await expect(row(anna, 'Orto')).toContainText('Sincronizzato')
})

test('your spaces: one of somebody else takes no room of mine', async ({ person, drive }) => {
  const anna = await person('anna'); await named(anna, 'Orto'); await connect(anna); await sync(anna); await anna.tap(anna.button('Chiudi le impostazioni'))
  const bea = await person('bea', await share(anna, drive, 'Orto')); await bea.tap(bea.button('Entra')); await expect.poll(async () => (await bea.state()).here).toBe('Orto')
  await bea.tap(bea.button('Profilo e impostazioni')); await expect(row(bea, 'Orto')).toContainText('Sincronizzato · Condiviso con ANNA · non occupa il tuo spazio'); await expect(row(bea, 'Orto').locator('span')).toHaveText('')
})

test('invite: files not there yet, wait and try again', async ({ person, drive }) => {
  const anna = await person('anna'); await named(anna, 'Orto'); await connect(anna); await sync(anna); await anna.tap(anna.button('Chiudi le impostazioni'))
  const bea = await person('bea', await share(anna, drive, 'Orto')); await bea.page.evaluate(() => { window.__empty = true })
  await bea.tap(bea.button('Entra')); await expect(bea.page.locator('#toast')).toContainText('aspetta un minuto')
  await bea.page.evaluate(() => { window.__empty = false }); await expect(bea.button('Entra')).toBeVisible({ timeout: 6000 }); await bea.tap(bea.button('Entra')); await expect.poll(async () => (await bea.state()).here).toBe('Orto')
})

const email = (who) => who.page.getByLabel('Email di chi vuoi invitare')
const ownSpace = async (person) => { const anna = await person('anna'); await named(anna, 'Orto'); await connect(anna); await sync(anna); await anna.tap(anna.button('Chiudi le impostazioni')); await anna.tap(await anna.space('Orto')); return anna }

test('invite by email: the folder is shared and the other comes in', async ({ person, drive }) => {
  const anna = await ownSpace(person); anna.count = 0
  await anna.tap(anna.button('Condividi')); await expect(email(anna)).toBeFocused(); await anna.page.keyboard.type('bea@example.com'); await anna.page.keyboard.press('Enter'); anna.within(1)
  await expect(anna.page.locator('#toast')).toContainText('Invito mandato a bea@example.com'); await expect(anna.page.locator('#invite')).toBeHidden()
  const folder = [...drive.files.values()].find((f) => f.mimeType.includes('folder')); expect([...folder.shared]).toEqual([['bea', 'writer']])
  expect(drive.mails.length).toBe(1); expect(drive.mails[0].to).toBe('bea@example.com'); expect(drive.mails[0].text).toContain('"Orto"')
  const bea = await person('bea', new URL(/https?:\S+/.exec(drive.mails[0].text)[0]).hash)
  await bea.tap(bea.button('Entra')); await expect.poll(async () => (await bea.state()).here).toBe('Orto')
  expect([...drive.files.values()].map((f) => new TextDecoder().decode(f.content)).join(), 'the address stays out of what is saved').not.toContain('bea@')
})

test('invite by email: a wrong address is said at once', async ({ person, drive }) => {
  const anna = await ownSpace(person), text = anna.page.locator('#inviteText'); await anna.tap(anna.button('Condividi'))
  await anna.page.keyboard.type('bea@'); await anna.tap(anna.button('Invita')); await expect(text).toHaveText('Questo indirizzo non sembra completo'); expect([...drive.files.values()].some((f) => f.mimeType.includes('folder'))).toBe(false)
  await email(anna).fill('nobody@example.com'); await anna.tap(anna.button('Invita')); await expect(text).toContainText('Google non accetta questo indirizzo'); await expect(email(anna)).toHaveValue('nobody@example.com')
  await email(anna).fill('Anna@example.com'); await anna.tap(anna.button('Invita')); await expect(text).toContainText('Questo è il tuo account')
  await anna.page.keyboard.press('Escape'); await expect(anna.page.locator('#invite')).toBeHidden(); expect((await anna.state()).here).toBe('Orto'); expect(drive.mails).toEqual([])
})

test('invite by email: shared, but the mail did not leave', async ({ person, drive }) => {
  const anna = await ownSpace(person); await anna.tap(anna.button('Condividi')); await anna.page.keyboard.type('nomail@example.com'); await anna.tap(anna.button('Invita'))
  await expect(anna.page.locator('#toast')).toContainText('l\'email non è partita'); await expect(anna.button('Copia il link')).toBeVisible()
  expect([...[...drive.files.values()].find((f) => f.mimeType.includes('folder')).shared.keys()]).toEqual(['nomail'])
})

test('invite by email: only who made the space invites', async ({ person, drive }) => {
  const anna = await ownSpace(person); await anna.tap(anna.page.getByRole('button', { name: /^Esci da/ }))
  const bea = await person('bea', await share(anna, drive, 'Orto')); await bea.tap(bea.button('Entra')); await expect.poll(async () => (await bea.state()).here).toBe('Orto')
  await bea.tap(bea.button('Condividi')); await bea.page.keyboard.type('carla@example.com'); await bea.tap(bea.button('Invita')); await expect(bea.page.locator('#inviteText')).toContainText(/chi ha creato/i); expect(drive.mails).toEqual([])
})

test('share: also from around a space of the map', async ({ person, drive }) => {
  const anna = await person('anna'), { page } = anna; await named(anna, 'Orto'); await connect(anna); await sync(anna); await anna.tap(anna.button('Chiudi le impostazioni')); anna.count = 0
  await anna.hold(await anna.space('Orto')); await page.waitForTimeout(400)
  const b = await page.locator('#around button:visible, #shape').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, l: r.left, t: r.top, r: r.right, b: r.bottom } })), { width, height } = page.viewportSize()
  expect(b.length).toBe(6); for (const k of b) { expect(k.l).toBeGreaterThanOrEqual(0); expect(k.t).toBeGreaterThanOrEqual(0); expect(k.r).toBeLessThanOrEqual(width); expect(k.b).toBeLessThanOrEqual(height) }
  for (const [i, p] of b.entries()) for (const q of b.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.y - q.y), 'one never covers another').toBeGreaterThanOrEqual((p.w + q.w) / 2 - 1)
  await anna.tap(page.locator('#around').getByRole('button', { name: 'Condividi' })); anna.within(2); await expect(page.locator('#inviteText')).toContainText('"Orto"'); await page.keyboard.type('bea@example.com'); await page.keyboard.press('Enter')
  await expect(page.locator('#toast')).toContainText('Invito mandato'); expect(drive.mails.length).toBe(1); expect((await anna.state()).here, 'I stay on the map').toBe('')

  await anna.tap(await anna.space('Orto')); await anna.hold(await anna.emptySpot({ inside: true })); await anna.tap(page.getByLabel('Nome dello spazio')); await page.keyboard.type('Semi'); await page.keyboard.press('Enter'); await anna.tap(page.getByRole('button', { name: /^Esci da/ }))
  await anna.hold(await anna.space('Orto / Semi')); await expect(page.locator('#around').getByRole('button', { name: 'Apri' })).toBeVisible(); await expect(page.locator('#around').getByRole('button', { name: 'Condividi' })).toHaveCount(0)
})

test('share: the link, without going to Drive', async ({ person, drive }) => {
  const anna = await ownSpace(person), { page } = anna; await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await anna.tap(anna.button('Condividi')); await anna.tap(anna.button('Copia il link')); await expect(page.locator('#toast')).toContainText('Funziona per chi hai invitato'); expect(page.context().pages().length).toBe(1)
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/#invite=drive\.\w+\.\w+$/); expect([...[...drive.files.values()].find((f) => f.mimeType.includes('folder')).shared]).toEqual([])
})
