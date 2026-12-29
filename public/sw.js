// Opens the app without a network. Built files have their content in the name, so they never go stale;
// the page itself is always asked to the network first, so an update arrives at the next opening.
const CACHE = 'spaces'
/** What reads PDF, Word and so on: big, and needed by few. Saved the first time it is used, and kept when the app changes. */
const LIBRARIES = 'spaces-libraries'
// some servers add "Vary: Origin", which would make a saved file impossible to find
const saved = (r) => caches.match(r, { ignoreVary: true })
/** Saves every built file, so even a game never opened before works offline, and drops the old ones. */
async function fill() {
  const c = await caches.open(CACHE), files = await (await fetch('files.json', { cache: 'no-store' })).json()
  const want = new Set(['./', ...files].map((f) => new URL(f, registration.scope).href))
  await Promise.all([...want].map(async (u) => { if (u.endsWith('/') || !(await c.match(u, { ignoreVary: true }))) await c.add(u) }))
  for (const r of await c.keys()) if (!want.has(r.url)) await c.delete(r)
}
/** A newer one takes the place of the older: same name, another content. */
async function keep(url, r) {
  const c = await caches.open(LIBRARIES), name = (u) => u.replace(/-[\w-]{8}(\.\w+)$/, '$1')
  await c.put(url, r)
  for (const k of await c.keys()) if (k.url !== url && name(k.url) === name(url)) await c.delete(k)
}
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(fill()) })
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('message', (e) => { if (e.data === 'fill') e.waitUntil(fill().catch(() => {})) })
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(async () => (await saved('./')) ?? Response.error()))
  else e.respondWith(saved(e.request).then(async (r) => {
    if (r) return r
    const now = await fetch(e.request)
    if (now.ok && new URL('libraries/', registration.scope).pathname === u.pathname.replace(/[^/]*$/, '')) e.waitUntil(keep(e.request.url, now.clone()).catch(() => {}))
    return now
  }))
})
