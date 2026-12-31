// People in their own browsers, on the same fake Drive, with our real server on Cloudflare's runtime. Google is not there: it is played by server/tests/google.ts.
import { test as base, expect } from '@playwright/test'
import { FakeGoogle } from '../../server/tests/google.ts'
import { CLAUDE, card } from '../../server/tests/agent.ts'
import { local } from '../../server/tests/local.ts'
import { FakeDrive } from '../unit/fake-drive.ts'
import { Hands } from './hands.mjs'
import { PICKER, sync } from './people.mjs'

const SIGN_IN = `(globalThis.google ??= {}).accounts = { oauth2: {
  initTokenClient: (o) => ({ requestAccessToken: async (more) => { __window(more?.prompt === 'select_account' ? 'token, which account' : 'token'); o.callback({ ...await __token(), scope: o.scope }) } }),
  initCodeClient: (o) => ({ requestCode: async () => { __window(o.select_account ? 'code, which account' : 'code'); o.callback({ code: await __code(), scope: o.scope }) } }) } }`

export const test = base.extend({
  drive: async ({}, use) => use(new FakeDrive()),
  google: async ({ drive }, use) => use(new FakeGoogle((u) => drive.token(u))),
  /** The page that was built with a server. */
  site: async ({ baseURL }, use) => { const u = new URL(baseURL); u.port = String(Number(u.port) + 1); await use(u.origin) },
  server: async ({ drive, google, site }, use) => {
    const s = await local({ google, vars: { PAGES: `${site}/` }, drive: async (q) => drive.fetch(q.url, { method: q.method, headers: Object.fromEntries(q.headers), ...(q.method !== 'GET' && { body: await q.arrayBuffer() }) }), site: (q) => (q.url === CLAUDE ? Response.json(card()) : null) })
    await use(s); await s.stop()
  },
  person: async ({ browser, drive, google, site, server, hasTouch, viewport }, use) => {
    const contexts = [], problems = []
    await use(async (user, hash = '', { problemsAllowed = false, before = false, changes = true, waiting: _, ...options } = {}) => {
      const who = { user, windows: [] }
      const context = await browser.newContext({ hasTouch, viewport, baseURL: site, serviceWorkers: 'block', locale: 'it-IT', ...options }); contexts.push(context)
      await context.exposeFunction('__window', (w) => { who.windows.push(w) })
      await context.exposeFunction('__token', () => { const t = drive.token(who.user); return { access_token: t.value, expires_in: t.seconds } })
      await context.exposeFunction('__code', () => google.code(who.user, site))
      await context.exposeFunction('__shown', (o) => drive.shown(o, who.user).map((p) => ({ id: p.id, parentId: p.folder, name: drive.files.get(p.id).name })))
      await context.exposeFunction('__grant', (ids) => ids.forEach((id) => drive.grant(id, who.user)))
      await context.route('https://accounts.google.com/gsi/client', (r) => r.fulfill({ contentType: 'text/javascript', body: SIGN_IN }))
      await context.route('https://apis.google.com/js/api.js', (r) => r.fulfill({ contentType: 'text/javascript', body: PICKER }))
      await context.route('https://drive.google.com/**', (r) => r.fulfill({ contentType: 'text/html', body: 'Drive' }))
      await context.route('https://www.googleapis.com/**', async (r) => {
        const q = r.request(), b = q.postDataBuffer()
        const a = await drive.fetch(q.url(), { method: q.method(), headers: q.headers(), ...(b && { body: new Blob([b]) }) })
        await r.fulfill({ status: a.status, headers: { ...Object.fromEntries(a.headers), 'access-control-allow-origin': '*', 'access-control-expose-headers': '*' }, body: Buffer.from(await a.arrayBuffer()) })
      })
      // the address is written in the page when it is built: here it becomes the one of this test
      await context.route(`${site}/assets/*.js`, async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).replaceAll('http://server.invalid', server.url) }) })
      // a server that is not up to date yet: it does not say that it carries news
      if (before) await context.route(`${server.url}/hands/ticket`, async (r) => { const a = await r.fetch(), { news: _, changes: __, ...rest } = await a.json(); await r.fulfill({ response: a, json: rest }) })
      // the one of 0.8.0: it carries the word, not the changes
      if (!changes) await context.route(`${server.url}/hands/ticket`, async (r) => { const a = await r.fetch(), { changes: _, ...rest } = await a.json(); await r.fulfill({ response: a, json: rest }) })
      // counted, because there must be none: two devices in touch would know each other's address
      await context.addInitScript(() => { const Real = RTCPeerConnection; window.__calls = 0; window.RTCPeerConnection = class extends Real { constructor(c) { super(c); window.__calls++ } } })
      // what goes out to the server, with the size of nothing: only how many and what
      await context.addInitScript(() => { window.__sent = []; const send = WebSocket.prototype.send; WebSocket.prototype.send = function (m) { window.__sent.push(m); return send.call(this, m) } })
      const page = await context.newPage()
      if (!problemsAllowed) page.on('pageerror', (e) => problems.push(`${user}: ${e.message}`))
      await page.goto('/' + hash)
      const hands = Object.assign(new Hands(page, await context.newCDPSession(page), !!hasTouch), who, { who })
      await hands.settle()
      return hands
    })
    for (const c of contexts) await c.close()
    expect(problems).toEqual([])
  },
})
export { expect, sync }

/** As if the hour were over: the short permission is gone, what stays is what the server gave. */
export const hourLater = (hands) => hands.page.evaluate(() => localStorage.removeItem('spaces.drive.session'))
export const openSettings = (hands) => hands.tap(hands.button('Profilo e impostazioni'))
export async function connect(hands) {
  await openSettings(hands); await hands.tap(hands.button('Collega Google Drive'))
  await expect(hands.page.locator('#sync')).toHaveText('Tutto sincronizzato, ora')
  await hands.tap(hands.button('Chiudi le impostazioni'))
}

/** Anna makes a space and shares it from Drive's own page, Bea comes in with the link. Both are inside it when this returns. */
export async function together({ person, drive }, options = {}) {
  const anna = await person('anna'); await connect(anna)
  await anna.hold(await anna.emptySpot())
  await anna.tap(anna.page.getByLabel('Nome dello spazio')); await anna.page.keyboard.type('Vacanza'); await anna.page.keyboard.press('Enter')
  await sync(anna)
  await anna.tap(anna.button('Condividi'))
  const [tab] = await Promise.all([anna.page.context().waitForEvent('page'), anna.tap(anna.button('Vedi o togli persone su Drive'))])
  await tab.waitForURL('https://drive.google.com/**'); await tab.close()
  const files = [...drive.files.values()], folder = files.find((f) => f.appProperties.kind === 'folder'), inside = files.filter((f) => f.parents.includes(folder.id))
  drive.share(folder.id, 'bea')
  const id = (kind) => inside.find((f) => f.appProperties.kind === kind).id, bea = await person('bea', `#invite=drive.${id('doc')}.${id('pack')}`, options)
  await bea.tap(bea.button('Entra')); await expect.poll(async () => (await bea.state()).here).toBe('Vacanza')
  // Anna learns that somebody came in at the next look at all her spaces
  if (!options.waiting) await expect(async () => { await anna.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); expect((await anna.space('Vacanza')).shared).toBe(true) }).toPass({ timeout: 8000 })
  return { anna, bea, folder: folder.id, doc: id('doc') }
}
/** The others' hands, as they are on this screen. */
export const handsOn = (who) => who.page.locator('#hands > div')
/** Only the positions: the tickets are something else. */
export const sent = (who) => who.page.evaluate(() => window.__sent.filter((m) => /^\[-?\d/.test(m)).length)
