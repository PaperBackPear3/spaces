// Two people, two browsers, one fake Drive (tests/unit/fake-drive.ts), and what they do again and again. It proves our side of the story, not Google's.
import { test as base, expect } from '@playwright/test'
import { FakeDrive } from '../unit/fake-drive.ts'
import { Hands } from './hands.mjs'

/* As Google's own, each of the two scripts works whichever comes first. */
/** The window ticks every file it lists, or those whose name matches `window.__tick`; with `window.__empty` it is closed. `window.__windows` is what each one listed. */
const SIGN_IN = `(globalThis.google ??= {}).accounts = { oauth2: { initTokenClient: (o) => ({ requestAccessToken: async () => o.callback({ ...await __token(), scope: o.scope }) }) } }`
export const PICKER = `gapi = { load: (n, o) => o.callback() };
(globalThis.google ??= {}).picker = { ViewId: {}, DocsViewMode: {}, Feature: {}, Action: { PICKED: 'picked', CANCEL: 'cancel', ERROR: 'error' },
  DocsView: class { constructor() { this.o = {} } setFileIds(ids) { this.o.ids = ids.split(','); return this } setMode() { return this } setMimeTypes(t) { this.o.types = t.split(','); return this } setOwnedByMe(me) { this.o.mine = me; return this } setIncludeFolders() { return this } setParent(f) { this.o.folder = f; return this } },
  PickerBuilder: class { constructor() { return new Proxy(this, { get: (t, k, me) => k === 'addView' ? (v) => (t.v ??= v, me) : k === 'setCallback' ? (f) => (t.f = f, me) : k === 'build' ? () => ({ setVisible: async () => { const l = await __shown(t.v.o); (window.__windows ??= []).push(l.map((d) => d.name)); const docs = window.__empty ? [] : l.filter((d) => (window.__tick ?? /./).test(d.name)); if (!docs.length) return t.f({ action: 'cancel' }); await __grant(docs.map((d) => d.id)); t.f({ action: 'picked', docs }) } }) : () => me }) } } }`

export const test = base.extend({
  drive: async ({}, use) => use(new FakeDrive()),
  person: async ({ browser, drive, baseURL, hasTouch, viewport }, use) => {
    const contexts = [], problems = []
    await use(async (user, hash = '', { apple = false } = {}) => {
      const context = await browser.newContext({ hasTouch, viewport, baseURL, serviceWorkers: 'block', ...(apple && { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' }) }); contexts.push(context)
      await context.exposeFunction('__token', () => { const t = drive.token(user); return { access_token: t.value, expires_in: t.seconds } })
      await context.exposeFunction('__shown', (o) => drive.shown(o, user).map((p) => ({ id: p.id, parentId: p.folder, name: drive.files.get(p.id).name })))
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
export const sync = (hands) => hands.page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); return window.spaces.flush() })
export const connect = async (who) => { await who.tap(who.button('Profilo e impostazioni')); await who.tap(who.button('Collega Google Drive')); await expect(who.page.locator('#sync')).toHaveText('Tutto sincronizzato, ora') }
export const named = async (who, name) => { await who.hold(await who.emptySpot()); await who.tap(who.page.getByLabel('Nome dello spazio')); await who.page.keyboard.type(name); await who.page.keyboard.press('Enter'); await who.tap(who.page.getByRole('button', { name: /^Esci da/ })) }
export const ownSpace = async (person) => { const anna = await person('anna'); await named(anna, 'Orto'); await connect(anna); await sync(anna); await anna.tap(anna.button('Chiudi le impostazioni')); await anna.tap(await anna.space('Orto')); return anna }
export async function openLink(anna) {
  await anna.page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await anna.tap(anna.button('Condividi')); await anna.tap(anna.button('Copia il link')); await expect(anna.page.locator('#toast')).toContainText('chi lo apre può solo guardare')
  return new URL(await anna.page.evaluate(() => navigator.clipboard.readText())).hash
}
export { expect }
