// Opens the app without a network. Built files have their content in the name, so they never go stale;
// the page itself is always asked to the network first, so an update arrives at the next opening.
const CACHE = 'spaces'
// some servers add "Vary: Origin", which would make a saved file impossible to find
const saved = (r) => caches.match(r, { ignoreVary: true })
/** Saves every built file, so even a game never opened before works offline, and drops the old ones. */
async function fill() {
  const c = await caches.open(CACHE), files = await (await fetch('files.json', { cache: 'no-store' })).json()
  const want = new Set(['./', ...files].map((f) => new URL(f, registration.scope).href))
  await Promise.all([...want].map(async (u) => { if (u.endsWith('/') || !(await c.match(u, { ignoreVary: true }))) await c.add(u) }))
  for (const r of await c.keys()) if (!want.has(r.url)) await c.delete(r)
}
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(fill()) })
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('message', (e) => { if (e.data === 'fill') e.waitUntil(fill().catch(() => {})) })
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(async () => (await saved('./')) ?? Response.error()))
  else e.respondWith(saved(e.request).then((r) => r ?? fetch(e.request)))
})
