// Two people, two browsers, one fake Drive.
import { readFileSync } from 'node:fs'
import { expect, connect, named, openLink, ownSpace, sync, test } from './people.mjs'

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
  const files = [...drive.files.values()], folder = files.find((f) => f.appProperties.kind === 'folder'), inside = files.filter((f) => f.parents.includes(folder.id))
  expect(inside.length, 'the document and its pack, nothing else').toBe(2)
  drive.share(folder.id, 'bea') // what Anna does in Drive's own page
  const [json, pack] = [inside.find((f) => f.appProperties.kind === 'doc'), inside.find((f) => f.appProperties.kind === 'pack')]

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

  await anna.page.context().setOffline(true); await expect(line).toContainText('Senza internet')
  await anna.page.context().setOffline(false); await expect(line).toHaveText('Tutto sincronizzato, ora')

  // Drive refuses, then it is well again
  let refusing = true
  await anna.page.route('https://www.googleapis.com/**', (r) => (refusing ? r.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' }, json: { error: { code: 403, message: 'full', errors: [{ reason: 'storageQuotaExceeded' }] } } }) : r.fallback()))
  await anna.page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')) })
  await expect(line).toContainText('Non ancora sincronizzato'); await expect(line).toContainText('Lo spazio su Google Drive è finito')
  refusing = false; await sync(anna); await expect(line).toHaveText('Tutto sincronizzato, ora')
})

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
  await expect(hint).toBeHidden(); await anna.tap(anna.button('Profilo e impostazioni')); await expect(hint).toContainText('Collega Google Drive per condividere i tuoi spazi')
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
/** Anna shares a space of hers. Returns the end of the address Bea receives. */
async function share(anna, drive, name) {
  await anna.tap(await anna.space(name))
  await anna.tap(anna.button('Condividi'))
  const [tab] = await Promise.all([anna.page.context().waitForEvent('page'), anna.tap(anna.button('Vedi o togli persone su Drive'))]); await expect(anna.button('Copia il link')).toBeVisible(); await tab.waitForURL('https://drive.google.com/**'); await tab.close()
  const files = [...drive.files.values()], folder = files.find((f) => f.appProperties.kind === 'folder' && f.name === name), inside = files.filter((f) => f.parents.includes(folder.id))
  drive.share(folder.id, 'bea')
  return `#invite=drive.${inside.find((f) => f.appProperties.kind === 'doc').id}.${inside.find((f) => f.appProperties.kind === 'pack').id}`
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

test('invite: to another file for a space I am in, it is refused and nothing changes', async ({ person, drive }) => {
  const anna = await ownSpace(person); await wrote(anna, 'basilico'); const bea = await person('bea', await share(anna, drive, 'Orto')); await bea.tap(bea.button('Entra')); await expect.poll(async () => (await bea.state()).here).toBe('Orto'); await sync(bea)
  // Carla, who is in it as well, makes files that say they are the same space, older than Anna's
  const ids = ['doc', 'pack'].map((kind) => { const f = [...drive.files.values()].find((x) => x.owner === 'anna' && x.appProperties.kind === kind && x.parents.some((p) => drive.files.get(p)?.shared.has('bea'))), id = `carlas-${kind}-0001`; drive.files.set(id, { ...f, id, owner: 'carla', createdTime: '2001-01-01T00:00:00.000Z', parents: ['root-carla'], appProperties: { ...f.appProperties }, content: f.content.slice(), shared: new Map([['bea', 'writer']]), granted: new Set(['carla']) }); return id })
  await bea.page.goto('about:blank'); await bea.page.goto(`/#invite=drive.${ids.join('.')}`); await bea.settle(); await sync(bea)
  // opened again, it is known to be shared only once the storage has said who is in it: before that, the invite would get the blame
  await expect.poll(async () => (await bea.state()).spaces.find((k) => k.path === 'Orto')?.shared).toBe(true); const before = await bea.state(); bea.count = 0; await bea.tap(bea.button('Entra')); bea.within(1)
  await expect(bea.page.locator('#toast')).toContainText('questo invito apre un’altra copia'); await bea.page.waitForTimeout(4500); await expect(bea.button('Entra'), 'not offered again').toBeHidden(); expect((await bea.state()).spaces).toEqual(before.spaces)
  await sync(bea); await bea.tap(await bea.space('Orto')); await wrote(bea, 'rosmarino'); await expect(async () => { await sync(anna); expect((await anna.thing('rosmarino'))?.in).toBe('Orto') }).toPass({ timeout: 6000 })
  for (const id of ids) expect(new TextDecoder().decode(drive.files.get(id).content)).not.toContain('rosmarino')
})

const email = (who) => who.page.getByLabel('Email di chi vuoi invitare')

test('invite by email: the folder is shared and the other comes in', async ({ person, drive }) => {
  const anna = await ownSpace(person); anna.count = 0
  await anna.tap(anna.button('Condividi')); await expect(email(anna)).toBeFocused(); await anna.page.keyboard.type('bea@example.com'); await anna.page.keyboard.press('Enter'); anna.within(1)
  await expect(anna.page.locator('#toast')).toContainText('Invito mandato a bea@example.com'); await expect(anna.page.locator('#invite')).toBeHidden()
  const folder = [...drive.files.values()].find((f) => f.appProperties.kind === 'folder'); expect([...folder.shared]).toEqual([['bea', 'writer']])
  expect(drive.mails.length).toBe(1); expect(drive.mails[0].to).toBe('bea@example.com'); expect(drive.mails[0].text).toContain('"Orto"')
  expect(drive.mails[0].text, 'the link comes first').toMatch(/^https?:\/\/\S+#invite=\S+\n/); expect(drive.mails[0].text).toContain('Il pulsante di Drive mostra solo i file')
  const bea = await person('bea', new URL(/https?:\S+/.exec(drive.mails[0].text)[0]).hash)
  await bea.tap(bea.button('Entra')); await expect.poll(async () => (await bea.state()).here).toBe('Orto')
  expect([...drive.files.values()].map((f) => new TextDecoder().decode(f.content)).join(), 'the address stays out of what is saved').not.toContain('bea@')
})

test('invite by email: a wrong address is said at once', async ({ person, drive }) => {
  const anna = await ownSpace(person), text = anna.page.locator('#inviteText'); await anna.tap(anna.button('Condividi'))
  await anna.page.keyboard.type('bea@'); await anna.tap(anna.button('Invita')); await expect(text).toHaveText('Questo indirizzo non sembra completo'); expect([...drive.files.values()].filter((f) => f.shared.size || f.description), 'nothing has been opened to anybody').toEqual([])
  await email(anna).fill('nobody@example.com'); await anna.tap(anna.button('Invita')); await expect(text).toContainText('Google non accetta questo indirizzo'); await expect(email(anna)).toHaveValue('nobody@example.com')
  await email(anna).fill('Anna@example.com'); await anna.tap(anna.button('Invita')); await expect(text).toContainText('Questo è il tuo account')
  await anna.page.keyboard.press('Escape'); await expect(anna.page.locator('#invite')).toBeHidden(); expect((await anna.state()).here).toBe('Orto'); expect(drive.mails).toEqual([])
})

test('invite by email: shared, but the mail did not leave', async ({ person, drive }) => {
  const anna = await ownSpace(person); await anna.tap(anna.button('Condividi')); await anna.page.keyboard.type('nomail@example.com'); await anna.tap(anna.button('Invita'))
  await expect(anna.page.locator('#toast')).toContainText('l\'email non è partita'); await expect(anna.button('Copia il link')).toBeVisible()
  expect([...[...drive.files.values()].find((f) => f.appProperties.kind === 'folder').shared.keys()]).toEqual(['nomail'])
})

test('invite by email: only who made the space invites', async ({ person, drive }) => {
  const anna = await ownSpace(person); await anna.tap(anna.page.getByRole('button', { name: /^Esci da/ }))
  const bea = await person('bea', await share(anna, drive, 'Orto')); await bea.tap(bea.button('Entra')); await expect.poll(async () => (await bea.state()).here).toBe('Orto')
  await bea.tap(bea.button('Condividi')); await bea.page.keyboard.type('carla@example.com'); await bea.tap(bea.button('Invita')); await expect(bea.page.locator('#inviteText')).toContainText(/chi ha creato/i); expect(drive.mails).toEqual([])
})

test('share: also from around a space of the map', { tag: '@layout' }, async ({ person, drive }) => {
  const anna = await person('anna'), { page } = anna; await named(anna, 'Orto'); await connect(anna); await sync(anna); await anna.tap(anna.button('Chiudi le impostazioni')); anna.count = 0
  await anna.hold(await anna.space('Orto')); await page.waitForTimeout(400)
  const b = await page.locator('#around button:visible, #shape').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, l: r.left, t: r.top, r: r.right, b: r.bottom } })), { width, height } = page.viewportSize()
  expect(b.length).toBe(6); for (const k of b) { expect(k.l).toBeGreaterThanOrEqual(0); expect(k.t).toBeGreaterThanOrEqual(0); expect(k.r).toBeLessThanOrEqual(width); expect(k.b).toBeLessThanOrEqual(height) }
  for (const [i, p] of b.entries()) for (const q of b.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.y - q.y), 'one never covers another').toBeGreaterThanOrEqual((p.w + q.w) / 2 - 1)
  await anna.tap(page.locator('#around').getByRole('button', { name: 'Condividi' })); anna.within(2); await expect(page.locator('#inviteText')).toContainText('«Orto»'); await page.keyboard.type('bea@example.com'); await page.keyboard.press('Enter')
  await expect(page.locator('#toast')).toContainText('Invito mandato'); expect(drive.mails.length).toBe(1); expect((await anna.state()).here, 'I stay on the map').toBe('')

  await anna.tap(await anna.space('Orto')); await anna.hold(await anna.emptySpot({ inside: true })); await anna.tap(page.getByLabel('Nome dello spazio')); await page.keyboard.type('Semi'); await page.keyboard.press('Enter'); await anna.tap(page.getByRole('button', { name: /^Esci da/ }))
  await anna.hold(await anna.space('Orto / Semi')); await expect(page.locator('#around').getByRole('button', { name: 'Apri' })).toBeVisible(); await expect(page.locator('#around').getByRole('button', { name: 'Condividi' })).toHaveCount(0)
})

/** Anna copies the link of her space. Returns the end of the address. */
const wrote = async (who, text) => { await who.tap(who.button('Aggiungi')); await who.tap(who.button('Scrivi')); await who.page.keyboard.type(text); await who.page.getByLabel('Testo della nota').blur(); await sync(who) }

test('open link: who opens it sees the space, with no sign-in', async ({ person, drive }) => {
  const anna = await ownSpace(person); await wrote(anna, 'pomodori'); await anna.page.locator('#file').setInputFiles({ name: 'orto.png', mimeType: 'image/png', buffer: await anna.page.screenshot() }); await expect.poll(async () => (await anna.thing('orto.png'))?.in).toBe('Orto'); await sync(anna)
  const hash = await openLink(anna); expect(hash).toMatch(/^#look=drive\.\w+\.\w+$/); expect(anna.page.context().pages().length, 'Drive does not open').toBe(1)
  expect([...[...drive.files.values()].find((f) => f.appProperties.kind === 'folder').shared]).toEqual([['anyone', 'reader']])

  const bea = await person('bea', hash), signed = []; bea.page.on('request', (r) => { if (r.url().includes('accounts.google')) signed.push(r.url()) })
  await expect.poll(async () => (await bea.state()).here, { timeout: 8000 }).toBe('Orto'); bea.within(0); expect((await bea.thing('pomodori')).in).toBe('Orto'); await expect(bea.page.locator('#toast')).toContainText('Ora questo spazio è sulla tua mappa')
  await expect.poll(() => bea.page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('spaces'); r.onsuccess = () => { const q = r.result.transaction('files').objectStore('files').getAllKeys(); q.onsuccess = () => { r.result.close(); ok(q.result.filter((k) => k !== '/label').length) } } })), { timeout: 8000 }).toBe(1) // the picture has arrived

  await wrote(anna, 'zucchine'); await expect(async () => { await sync(bea); expect((await bea.thing('zucchine'))?.in).toBe('Orto') }).toPass({ timeout: 8000 })
  await bea.page.evaluate(() => window.spaces.flush()); await bea.page.reload(); await bea.settle(); expect(await bea.space('Orto'), 'it stays on my map').toBeDefined()
  expect(signed).toEqual([]); await bea.tap(bea.button('Profilo e impostazioni')); await expect(row(bea, 'Orto')).toContainText('Solo da guardare')
})

test('open link: looking changes nothing', async ({ person, drive }) => {
  const anna = await ownSpace(person); await wrote(anna, 'pomodori'); const bea = await person('bea', await openLink(anna)), { page } = bea, toast = page.locator('#toast'); await expect.poll(async () => (await bea.state()).here, { timeout: 8000 }).toBe('Orto')
  const all = async () => { const { items, spaces: [s] } = await bea.state(); return items.map((i) => [i.id, i.in, i.text, ...[i.w, i.x - s.x, i.y - s.y].map((v) => Math.round((v / s.r) * 100))]) }, before = await all(), json = () => [...drive.files.values()].filter((f) => f.appProperties.kind === 'doc').map((f) => f.rev).join(), rev = json()
  await expect(bea.button('Aggiungi')).toBeHidden(); await expect(page.locator('#paste')).toBeHidden(); await expect(bea.button('Condividi')).toBeHidden(); expect(await page.getByLabel('Nome dello spazio').getAttribute('readonly')).not.toBeNull()
  await bea.hold(await bea.emptySpot({ inside: true })); await expect(toast).toContainText('Qui puoi solo guardare'); expect((await bea.state()).spaces.length).toBe(1)
  await bea.hold(await bea.thing('pomodori')); expect(await page.locator('#around button:visible').allTextContents()).toEqual(['Copia']); await expect(page.locator('#shape')).toBeHidden(); await page.keyboard.press('Escape')
  await page.evaluate(() => { const d = new DataTransfer(); d.setData('text/plain', 'intruso'); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true })) }); await page.keyboard.type('x'); await bea.settle()
  const t = await bea.thing('pomodori'); await bea.drag(t, [{ x: t.x + 60, y: t.y + 60 }]); expect(await all()).toEqual(before)
  await sync(bea); expect(json()).toBe(rev)
  // on my map it is mine to place, to colour for me and to take off
  await bea.tap(page.getByRole('button', { name: /^Esci da/ })); await bea.hold(await bea.space('Orto')); await expect(page.locator('#around').getByRole('button')).toHaveText(['Apri', 'Fissa', 'Modifica', 'Togli']); await bea.tap(page.locator('#around').getByRole('button', { name: 'Togli dalla mia mappa' })); await sync(bea); expect((await bea.state()).spaces).toEqual([])
})

test('files: only looking, opening one changes nothing', async ({ person, drive }) => {
  const anna = await ownSpace(person); await anna.page.route(/\/assets\/text-.*\.js$/, (r) => r.fulfill({ contentType: 'text/javascript', body: 'export default{draws:false,skill:()=>({})}' })) // a file from before there were covers
  await anna.page.locator('#file').setInputFiles({ name: 'lista.txt', mimeType: '', buffer: Buffer.from('Pane') }); await expect.poll(async () => (await anna.thing('lista.txt'))?.in).toBe('Orto'); await sync(anna)
  const bea = await person('bea', await openLink(anna)), { page } = bea, revs = () => [...drive.files.values()].map((f) => f.rev).join(); await expect.poll(async () => (await bea.state()).here, { timeout: 8000 }).toBe('Orto'); await bea.settle()
  const before = (await bea.thing('lista.txt')).o, there = revs(), t = await bea.thing('lista.txt'); await bea.tap(t); await bea.tap(t)
  await expect(page.frameLocator('#viewer iframe').frameLocator('iframe').locator('pre')).toHaveText('Pane', { timeout: 8000 }); await page.waitForTimeout(1200); await page.keyboard.press('Escape'); await sync(bea)
  expect((await bea.thing('lista.txt')).o).toEqual(before); expect(before.cover).toBeUndefined(); expect(revs()).toBe(there); await expect(page.locator('#toast'), 'it did not even try').not.toContainText('solo guardare'); await expect(page.locator('#undo')).toBeHidden()
})

test('open link: the copy never goes to the drive of who looks', async ({ person, drive }) => {
  const anna = await ownSpace(person), bea = await person('bea', await openLink(anna)); await expect.poll(async () => (await bea.state()).here, { timeout: 8000 }).toBe('Orto')
  await bea.tap(bea.page.getByRole('button', { name: /^Esci da/ })); await connect(bea); await sync(bea); await sync(bea)
  expect([...drive.files.values()].filter((f) => f.owner === 'bea').map((f) => f.appProperties.doc).filter((d) => d !== 'map')).toEqual([])
})

test('open link: closed, nobody new comes in', async ({ person }) => {
  const anna = await ownSpace(person), hash = await openLink(anna), bea = await person('bea', hash); await expect.poll(async () => (await bea.state()).here, { timeout: 8000 }).toBe('Orto')
  await anna.tap(anna.button('Profilo e impostazioni')); await expect(row(anna, 'Orto')).toContainText('chi ha il link può guardare'); await anna.tap(anna.button('Chiudi le impostazioni'))
  await anna.tap(anna.button('Condividi')); await anna.tap(anna.button('Disattiva il link')); await expect(anna.page.locator('#toast')).toContainText('Link disattivato')
  await sync(bea); await bea.tap(bea.button('Profilo e impostazioni')); await expect(row(bea, 'Orto')).toContainText('Link disattivato')
  const carla = await person('carla', hash); await expect(carla.page.locator('#toast')).toContainText('Questo link non è più attivo'); expect((await carla.state()).spaces).toEqual([])
  const wrong = await person('dario', '#look=drive.x'); await expect(wrong.page.locator('#toast')).toContainText(/invito|link/i)
})

test('open link: invited later, one can change things', async ({ person, drive }) => {
  const anna = await ownSpace(person), hash = await openLink(anna), bea = await person('bea', hash); await expect.poll(async () => (await bea.state()).here, { timeout: 8000 }).toBe('Orto'); await bea.page.evaluate(() => window.spaces.flush())
  await anna.tap(anna.button('Condividi')); await anna.page.keyboard.type('bea@example.com'); await anna.page.keyboard.press('Enter'); await expect(anna.page.locator('#toast')).toContainText('Invito mandato')
  await bea.page.goto('about:blank'); await bea.page.goto('/' + new URL(/https?:\S+/.exec(drive.mails[0].text)[0]).hash); await bea.settle(); await bea.tap(bea.button('Entra')); await expect.poll(async () => (await bea.state()).here).toBe('Orto')
  await wrote(bea, 'basilico'); await expect(async () => { await sync(anna); expect((await anna.thing('basilico'))?.in).toBe('Orto') }).toPass({ timeout: 6000 }); expect((await bea.state()).spaces.length).toBe(1)
})

test('many: not where one can only look', async ({ person }) => {
  const anna = await ownSpace(person); await wrote(anna, 'pomodori'); const bea = await person('bea', await openLink(anna)), { page } = bea; await expect.poll(async () => (await bea.state()).here, { timeout: 8000 }).toBe('Orto')
  await bea.hold(await bea.thing('pomodori')); await expect(page.locator('#pickMore')).toBeHidden(); await page.keyboard.press('Escape')
  await page.keyboard.press('ControlOrMeta+a'); expect((await bea.state()).picked).toEqual([]); await page.keyboard.press('Delete'); expect(await bea.thing('pomodori')).toBeDefined()
})

test('looks: looking changes nothing, in any look', async ({ person, drive }) => {
  const anna = await ownSpace(person); await wrote(anna, 'pomodori'); const bea = await person('bea', await openLink(anna)), { page } = bea; await expect.poll(async () => (await bea.state()).here, { timeout: 8000 }).toBe('Orto')
  // that her space is open is also on her map, which leaves a little later: it is not what is looked at here
  await sync(anna)
  const all = async () => { const { items, spaces: [s] } = await bea.state(); return [s.path, s.colAll, ...items.map((i) => [i.id, i.in, i.text, ...[i.w, i.x - s.x, i.y - s.y].map((v) => Math.round((v / s.r) * 100))])] }, before = await all(), json = () => [...drive.files.values()].filter((f) => f.appProperties.kind === 'doc').map((f) => f.rev).join(), rev = json()
  // the look is of my map: that one is mine to choose
  await bea.tap(page.locator('#exit')); const was = (await bea.state()).look; await bea.tap(page.locator('#crayon')); await bea.tap(bea.button('Ritagli')); await bea.tap(page.locator('#crayon')); expect((await bea.state()).look).not.toBe(was)
  await bea.tap(await bea.space('Orto')); await expect(bea.button('Aggiungi')).toBeHidden(); await expect(page.locator('#paste')).toBeHidden()
  await bea.hold(await bea.emptySpot({ inside: true })); expect((await bea.state()).spaces.length).toBe(1)
  await bea.hold(await bea.thing('pomodori')); expect(await page.locator('#around button:visible').allTextContents()).toEqual(['Copia']); await expect(page.locator('#shape')).toBeHidden(); await page.keyboard.press('Escape')
  const t = await bea.thing('pomodori'); await bea.drag(t, [{ x: t.x + 60, y: t.y + 60 }]); expect(await all()).toEqual(before); await sync(bea); expect(json()).toBe(rev)
})

test('tiles: a space to look at moves only on my map', async ({ person }) => {
  const anna = await ownSpace(person); for (const n of ['Rose', 'Viole']) { await anna.tap(anna.button('Aggiungi')); await anna.tap(anna.button('Nuovo spazio')); await anna.tap(anna.page.getByLabel('Nome dello spazio')); await anna.page.keyboard.type(n); await anna.page.keyboard.press('Enter'); await anna.tap(anna.page.locator('#exit')) }
  await sync(anna); const bea = await person('bea', await openLink(anna)), { page } = bea; await expect.poll(async () => (await bea.state()).here, { timeout: 8000 }).toBe('Orto'); await bea.tap(page.locator('#exit'))
  await bea.tap(page.locator('#crayon')); await bea.tap(bea.button('Mattonelle')); await bea.tap(page.locator('#crayon'))
  for (const n of ['Mio', 'Altro']) { await bea.tap(bea.button('Aggiungi')); await bea.tap(bea.button('Nuovo spazio')); await bea.tap(page.getByLabel('Nome dello spazio')); await page.keyboard.type(n); await page.keyboard.press('Enter'); await bea.tap(page.locator('#exit')) }
  const at = async () => Object.fromEntries((await bea.state()).spaces.map((k) => [k.path, [k.x, k.y].map(Math.round)])), near = (k, side) => ({ x: k.x, y: k.y + side * (k.h / 2 - 10) })
  const was = await at(); await bea.drag(await bea.space('Orto'), [async () => near(await bea.space('Altro'), 1)]); expect(await at(), 'on my map it is one of mine').not.toEqual(was)
  const o = await bea.space('Orto'); await bea.tap({ x: o.x, y: o.y - o.h * 0.4 }); await expect.poll(() => bea.space('Orto / Viole')).toBeDefined(); await bea.settle(); const inside = await at()
  await bea.drag(await bea.space('Orto / Viole'), [async () => near(await bea.space('Orto / Rose'), -1)]); await expect(page.locator('#toast')).toContainText('Qui puoi solo guardare'); expect(await at()).toEqual(inside)
  await bea.hold(await bea.space('Orto / Rose')); await expect(page.locator('#shape')).toBeHidden()
})

test('glimpse: looking at the map asks nothing of Drive', async ({ person, drive }) => {
  const anna = await ownSpace(person), { page } = anna; await wrote(anna, 'pomodori'); await page.locator('#file').setInputFiles({ name: 'orto.png', mimeType: 'image/png', buffer: await page.screenshot() }); await expect.poll(async () => (await anna.thing('orto.png'))?.in).toBe('Orto'); await sync(anna); await anna.tap(page.locator('#exit'))
  await anna.tap(page.locator('#crayon')); await anna.tap(anna.button('Ritagli')); await anna.tap(page.locator('#crayon')); await sync(anna); expect((await anna.space('Orto')).shows.length).toBe(2)
  // the picture is no longer on this device, as on a new one: it is asked for when one goes in, not to look from outside
  await page.evaluate(async () => { const db = await new Promise((ok) => { const r = indexedDB.open('spaces'); r.onsuccess = () => ok(r.result) }), t = db.transaction('files', 'readwrite'); t.objectStore('files').clear(); await new Promise((ok) => { t.oncomplete = ok }); db.close() })
  const files = [...drive.files.values()].filter((f) => ['pack', 'file'].includes(f.appProperties?.kind)).map((f) => `GET /drive/v3/files/${f.id}`), pictures = () => drive.log.filter((l) => files.includes(l)).length; expect(files.length).toBeGreaterThan(0); const before = pictures()
  await page.reload(); await anna.settle(); await sync(anna); await anna.pinch({ x: 200, y: 400 }, 0.9); await page.waitForTimeout(1200); expect((await anna.state()).spaces[0].shows.length).toBe(2); expect(pictures()).toBe(before)
  await anna.tap(await anna.space('Orto')); await expect.poll(pictures).toBeGreaterThan(before)
})

const pinsOf = async (who) => (await who.state()).pins, pinnedNames = async (who) => (await pinsOf(who)).map((p) => p.name)
test('pins: they follow me on my other device', async ({ person }) => {
  const anna = await ownSpace(person); await anna.tap(anna.page.locator('#exit')); await named(anna, 'Viaggi'); await sync(anna); if ((await anna.state()).here) await anna.tap(anna.page.locator('#exit'))
  for (const n of ['Viaggi', 'Orto']) { await anna.hold(await anna.space(n)); await anna.tap(anna.button('Fissa')) } await sync(anna); expect(await pinnedNames(anna)).toEqual(['Viaggi', 'Orto'])
  const other = await person('anna'); await connect(other); await sync(other); await other.tap(other.button('Chiudi le impostazioni')); await expect.poll(() => pinnedNames(other)).toEqual(['Viaggi', 'Orto'])
  await other.hold((await pinsOf(other))[0]); await other.tap(other.button('Sgancia')); await sync(other); await sync(anna); await expect.poll(() => pinnedNames(anna)).toEqual(['Orto'])
})

test('pins: nobody else sees them', async ({ person, drive }) => {
  const anna = await ownSpace(person); await wrote(anna, 'pomodori'); await anna.tap(anna.page.locator('#exit')); await anna.hold(await anna.space('Orto')); await anna.tap(anna.button('Fissa')); await sync(anna); expect(await pinnedNames(anna)).toEqual(['Orto'])
  // only my map knows: what is given to others says nothing of it
  const text = (f) => new TextDecoder().decode(f.content), docs = [...drive.files.values()].filter((f) => f.appProperties.kind === 'doc'); expect(docs.filter((f) => text(f).includes('pin_')).length).toBe(1); expect(docs.filter((f) => text(f).includes('pomodori')).some((f) => text(f).includes('pin'))).toBe(false)
  await anna.tap(await anna.space('Orto')); const bea = await person('bea', await openLink(anna)); await expect.poll(async () => (await bea.state()).here, { timeout: 8000 }).toBe('Orto'); expect(await pinsOf(bea)).toEqual([])
})

test('pins: a space to look at can be pinned, not changed', async ({ person, drive }) => {
  const anna = await ownSpace(person); await wrote(anna, 'pomodori'); const bea = await person('bea', await openLink(anna)), { page } = bea; await expect.poll(async () => (await bea.state()).here, { timeout: 8000 }).toBe('Orto')
  await bea.tap(page.locator('#pin')); expect(await pinnedNames(bea)).toEqual(['Orto']); await bea.tap(page.locator('#exit')); await named(bea, 'Mio'); if (!(await bea.state()).here) await bea.tap(await bea.space('Mio')); await wrote(bea, 'cipolle')
  await sync(anna) // where her folder is, she writes on her own map a moment later: that is not what is being looked for
  const json = () => [...drive.files.values()].filter((f) => f.appProperties.kind === 'doc').map((f) => f.rev).join(), rev = json(), n = await bea.thing('cipolle'); await page.waitForTimeout(600)
  await bea.drag(n, [async () => { const [p] = await pinsOf(bea); return { x: p.x, y: p.y } }]); await expect(page.locator('#toast')).toContainText('Qui puoi solo guardare'); expect((await bea.thing('cipolle')).in).toBe('Mio'); await sync(bea); expect(json()).toBe(rev)
})

test('together: a space to look at stays as it is', { tag: '@layout' }, async ({ person, drive }) => {
  test.setTimeout(45_000) // a long story
  const anna = await ownSpace(person); await wrote(anna, 'pomodori'); const bea = await person('bea', await openLink(anna)), { page } = bea; await expect.poll(async () => (await bea.state()).here, { timeout: 8000 }).toBe('Orto')
  await bea.tap(page.locator('#pin')); await bea.tap(page.locator('#exit')); await named(bea, 'Mio'); if (!(await bea.state()).here) await bea.tap(await bea.space('Mio')); await wrote(bea, 'cipolle'); await bea.tap(page.locator('#pin'))
  await sync(anna) // where her folder is, she writes on her own map a moment later: that is not what is being looked for
  const json = () => [...drive.files.values()].filter((f) => f.appProperties.kind === 'doc').map((f) => f.rev).join(), rev = json(), panes = () => page.evaluate(() => window.spaces.panes()), pane = async (n) => (await panes()).find((p) => p.place === n), thing = async (n, text) => (await pane(n)).items.find((i) => i.text === text && i.in === n)
  await bea.tap((await page.evaluate(() => window.spaces.many())).all); expect((await panes()).map((p) => p.place).sort()).toEqual(['Mio', 'Orto']); await expect.poll(() => thing('Orto', 'pomodori')).toBeTruthy()
  // nothing goes in, nothing comes out, nothing moves
  const middle = async (n) => { const { box: b } = await pane(n); return { x: b.x + b.w / 2, y: b.y + b.h - 24 } }
  await bea.drag(await thing('Mio', 'cipolle'), [await middle('Orto')]); await expect(page.locator('#toast')).toContainText('Qui puoi solo guardare'); expect(await thing('Mio', 'cipolle')).toBeTruthy(); expect(await thing('Orto', 'cipolle')).toBeUndefined()
  const was = await thing('Orto', 'pomodori'); await bea.drag(was, [await middle('Mio')]); expect(await thing('Orto', 'pomodori')).toBeTruthy(); expect(await thing('Mio', 'pomodori')).toBeUndefined()
  await bea.twice(await middle('Orto')); await expect(page.locator('#menu').getByRole('button', { name: 'Scrivi' })).toBeHidden(); await sync(bea); expect(json()).toBe(rev)
})

const forWhom = (who) => who.page.locator('#options').getByRole('button'), given = (who) => who.page.locator('#looks').getByRole('button', { name: 'Orto', exact: true }), lookOf = async (who, name) => (await who.state()).spaces.find((s) => s.path === name)?.look, pen = (who) => who.page.locator('#crayon')
const dress = async (who, look) => { await who.tap(pen(who)); await who.tap(who.button(look)); await who.tap(pen(who)) }
/** Two people in the same space, and both can write there. */
async function together(person, drive, text) {
  const anna = await person('anna'); await named(anna, 'Orto'); await connect(anna); await sync(anna); await anna.tap(anna.button('Chiudi le impostazioni')); await anna.tap(await anna.space('Orto')); await wrote(anna, text); await anna.tap(anna.page.locator('#exit'))
  const bea = await person('bea', await share(anna, drive, 'Orto')); await bea.tap(bea.button('Entra')); await expect.poll(async () => (await bea.state()).here, { timeout: 8000 }).toBe('Orto'); if (!(await anna.state()).here) await anna.tap(await anna.space('Orto')); return { anna, bea }
}
test('here: everybody in it sees it, from outside too', async ({ person, drive }) => {
  const { anna, bea } = await together(person, drive, 'pomodori'); await dress(anna, 'Ritagli'); await sync(anna); await sync(bea); await expect.poll(() => lookOf(bea, 'Orto')).toContain('tempera'); expect(await lookOf(bea, 'Orto')).toBe(await lookOf(anna, 'Orto'))
  await bea.tap(bea.page.locator('#exit')); expect(await lookOf(bea, 'Orto')).toContain('tempera')
  // whoever is in it can change it, for everybody
  await bea.tap(await bea.space('Orto')); await bea.tap(pen(bea)); await expect(forWhom(bea)).toHaveText(['Per tutti', 'Solo per me', 'Fatto']); await bea.tap(bea.button('Quaderno')); await sync(bea); await sync(anna); await expect.poll(() => lookOf(anna, 'Orto')).toContain('stripes')
})

test('here: my own way, for me only', async ({ person, drive }) => {
  const { anna, bea } = await together(person, drive, 'pomodori'); await dress(anna, 'Mattonelle'); await sync(anna); await sync(bea); await expect.poll(() => lookOf(bea, 'Orto')).toContain('tiles')
  await bea.tap(pen(bea)); await bea.tap(bea.button('Solo per me')); await bea.tap(bea.button('Come il resto')); expect(await lookOf(bea, 'Orto')).toContain('crayon'); await expect(bea.button('Solo per me')).toHaveAttribute('aria-pressed', 'true'); await sync(bea); await sync(anna); expect(await lookOf(anna, 'Orto')).toContain('tiles')
  // one of its own, only for me: my map stays as it is
  const map = (await bea.state()).look
  await bea.tap(bea.button('Ritagli')); expect(await lookOf(bea, 'Orto')).toContain('tempera'); expect((await bea.state()).look).toBe(map); await sync(bea); await sync(anna); expect(await lookOf(anna, 'Orto')).toContain('tiles')
  await bea.tap(bea.button('Per tutti')); expect(await lookOf(bea, 'Orto')).toContain('tiles'); await bea.tap(bea.button('Annulla')); expect(await lookOf(bea, 'Orto')).toContain('tempera')
  await bea.page.evaluate(() => window.spaces.flush()); await bea.page.reload(); await bea.settle(); expect(await lookOf(bea, 'Orto'), 'also after').toContain('tempera')
})

test('pencil: a map with "my own way" opens as it was', async ({ person, drive }) => {
  const { anna, bea } = await together(person, drive, 'pomodori'), { page } = bea; await dress(anna, 'Ritagli'); await sync(anna); await sync(bea); await expect.poll(() => lookOf(bea, 'Orto')).toContain('tempera')
  // as the versions before this one wrote it, while the app is not open
  const app = page.url(); await page.evaluate(() => window.spaces.flush()); await page.goto('/icon.svg'); await page.evaluate(async () => {
    const db = await new Promise((ok) => { const r = indexedDB.open('spaces'); r.onsuccess = () => ok(r.result) }), t = db.transaction('docs', 'readwrite'), docs = t.objectStore('docs')
    const d = await new Promise((ok) => { const r = docs.get('map'); r.onsuccess = () => ok(r.result) }), S = Object.values(d.doc.objects.me)[0][1], id = (await new Promise((ok) => { const r = docs.getAllKeys(); r.onsuccess = () => ok(r.result) })).find((k) => k !== 'map' && d.doc.objects[k]?.type?.[0] === 'place'); d.doc.objects[`mine_${id}`] = { ...d.doc.objects[`mine_${id}`], type: ['mine', S], plain: [true, S] }; docs.put(d, 'map'); await new Promise((ok) => { t.oncomplete = ok }); db.close()
  }); await page.goto(app); await bea.settle(); expect(await lookOf(bea, 'Orto')).toBe((await bea.state()).look); if (!(await bea.state()).here) await bea.tap(await bea.space('Orto'))
  await bea.tap(pen(bea)); await expect(bea.button('Solo per me')).toHaveAttribute('aria-pressed', 'true'); await expect(bea.button('Come il resto')).toHaveAttribute('aria-pressed', 'true'); await bea.tap(bea.button('Per tutti')); expect(await lookOf(bea, 'Orto')).toBe(await lookOf(anna, 'Orto'))
})

test('here: taking it', async ({ person, drive }) => {
  const { anna, bea } = await together(person, drive, 'pomodori'); await dress(anna, 'Ritagli'); await sync(anna); await sync(bea); await expect.poll(() => lookOf(bea, 'Orto')).toContain('tempera'); const was = (await bea.state()).look
  await bea.tap(pen(bea)); await expect(given(bea)).toHaveCount(0); await bea.tap(bea.button('Modifica tutto')); await given(bea).evaluate((b) => b.scrollIntoView({ inline: 'nearest' })); await bea.tap(given(bea)); expect((await bea.state()).look).toBe(await lookOf(anna, 'Orto')); await bea.tap(bea.button('Annulla')); expect((await bea.state()).look).toBe(was)
})

test('here: a space to look at keeps its look', async ({ person, drive }) => {
  const anna = await ownSpace(person); await wrote(anna, 'pomodori'); await dress(anna, 'Ritagli'); await sync(anna); const bea = await person('bea', await openLink(anna)), { page } = bea; await expect.poll(async () => (await bea.state()).here, { timeout: 8000 }).toBe('Orto'); expect(await lookOf(bea, 'Orto')).toContain('tempera')
  const json = () => [...drive.files.values()].filter((f) => f.appProperties.kind === 'doc').map((f) => f.rev).join(); await sync(bea); const rev = json()
  await bea.tap(pen(bea)); await expect(forWhom(bea)).toHaveText(['Solo per me', 'Fatto']); await expect(given(bea)).toHaveAttribute('aria-pressed', 'true'); await bea.tap(bea.button('Come il resto')); expect(await lookOf(bea, 'Orto')).toContain('crayon'); await bea.button('Quaderno').evaluate((b) => b.scrollIntoView({ inline: 'nearest' })); await bea.tap(bea.button('Quaderno')); expect(await lookOf(bea, 'Orto')).toContain('stripes'); await given(bea).evaluate((b) => b.scrollIntoView({ inline: 'nearest' })); await bea.tap(given(bea)); expect(await lookOf(bea, 'Orto')).toContain('tempera')
  await sync(bea); expect(json()).toBe(rev)
})

test('apart: with others', async ({ person, drive }) => {
  test.setTimeout(45_000) // a long story
  const { anna, bea } = await together(person, drive, 'pomodori'), card = async (who) => (await who.thing('pomodori')).look, was = await card(bea), paint = async (who, look) => { await who.hold(await who.thing('pomodori')); await who.tap(who.button('Modifica')); await who.tap(who.button(look)); await who.page.keyboard.press('Escape'); await who.settle(); await sync(who) }
  await paint(anna, 'Ritagli'); await sync(bea); await expect.poll(() => card(bea)).toBe(await card(anna)); expect(await card(bea)).not.toBe(was); expect(await lookOf(bea, 'Orto'), 'only that').toBe(was)
  // my own way hides it, for me only
  await bea.tap(pen(bea)); await bea.tap(bea.button('Solo per me')); await bea.tap(bea.button('Come il resto')); expect(await card(bea)).toBe(was); await sync(bea); await sync(anna); expect(await card(anna)).not.toBe(was)
  await bea.tap(bea.button('Per tutti')); expect(await card(bea)).toBe(await card(anna)); await bea.tap(pen(bea))
  // whoever can write there can change it, for everybody
  await paint(bea, 'Come il resto'); await sync(anna); await expect.poll(() => card(anna)).toBe(was); await paint(anna, 'Quaderno')
  // who can only look sees it, and does not find how to change it
  const carl = await person('carl', await openLink(anna)); await expect.poll(async () => (await carl.state()).here, { timeout: 8000 }).toBe('Orto'); expect(await card(carl)).toBe(await card(anna)); await carl.hold(await carl.thing('pomodori')); await expect(carl.page.locator('#around').getByRole('button', { name: 'Copia' })).toBeVisible(); await expect(carl.page.locator('#around').getByRole('button', { name: 'Modifica' })).toHaveCount(0)
})
