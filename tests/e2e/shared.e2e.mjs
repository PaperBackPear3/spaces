// Two people, two browsers, one fake Drive (tests/unit/fake-drive.ts). It proves our side of the story, not Google's.
import { test as base, expect } from '@playwright/test'
import { FakeDrive } from '../unit/fake-drive.ts'
import { Hands } from './hands.mjs'

const SIGN_IN = `google = { accounts: { oauth2: { initTokenClient: (o) => ({ requestAccessToken: async () => o.callback({ ...await __token(), scope: o.scope }) }) } }, picker: null }`
const PICKER = `gapi = { load: (n, o) => o.callback() }
google.picker = { ViewId: {}, DocsViewMode: {}, Feature: {}, Action: { PICKED: 'picked', CANCEL: 'cancel', ERROR: 'error' },
  DocsView: class { setFileIds(ids) { this.ids = ids; return this } setMode() { return this } },
  PickerBuilder: class { constructor() { return new Proxy(this, { get: (t, k, me) => k === 'addView' ? (v) => (t.v = v, me) : k === 'setCallback' ? (f) => (t.f = f, me) : k === 'build' ? () => ({ setVisible: async () => { await __grant(t.v.ids.split(',')); t.f({ action: 'picked' }) } }) : () => me }) } } }`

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
  const anna = await person('anna')
  await anna.hold(await anna.emptySpot())
  await anna.tap(anna.page.getByLabel('Nome dello spazio')); await anna.page.keyboard.type('Vacanza'); await anna.page.keyboard.press('Enter')
  await anna.page.locator('#file').setInputFiles({ name: 'mare.png', mimeType: 'image/png', buffer: await anna.page.screenshot() })
  await expect.poll(async () => (await anna.thing('mare.png'))?.in).toBe('Vacanza')
  await anna.tap(anna.page.getByRole('button', { name: /^Esci da/ }))
  await anna.tap(anna.button('Profilo e impostazioni')); await anna.tap(anna.button('Collega Google Drive'))
  await expect(anna.page.locator('#dataText')).toContainText('Google Drive'); await sync(anna)
  await anna.tap(anna.button('Chiudi le impostazioni')); await anna.tap(await anna.space('Vacanza'))

  const [tab] = await Promise.all([anna.page.context().waitForEvent('page'), anna.tap(anna.button('Condividi'))])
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

  await bea.tap(bea.button('Aggiungi')); await bea.tap(bea.button('Scrivi')); await bea.page.keyboard.type('porto io le carte'); await bea.page.getByLabel('Testo della nota').blur()
  await sync(bea)
  await expect(async () => { await sync(anna); expect((await anna.thing('porto io le carte'))?.in).toBe('Vacanza') }).toPass({ timeout: 6000 })
  expect((await anna.space('Vacanza')).shared).toBe(true)

  await bea.tap(bea.page.getByRole('button', { name: /^Esci da/ })); await bea.settle()
  await bea.hold(await bea.space('Vacanza')); await bea.tap(bea.button('Togli dalla mia mappa')); await sync(bea); await sync(anna)
  expect(await anna.space('Vacanza'), 'leaving does not delete it for the others').toBeDefined()
})
