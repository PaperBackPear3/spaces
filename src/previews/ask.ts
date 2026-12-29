import type { Ask, Site } from '../ports/preview.ts'

/** The browser's own `fetch`, or a fake one in tests. */
export type Fetch = (address: string, init: RequestInit) => Promise<Response>

const PATIENCE = 8000
const LONGEST_ANSWER = 64 * 1024
const BIGGEST_PICTURE = 2 * 1024 * 1024
/** Named one by one: an SVG is a page that can hold anything, not a picture. */
const PICTURE = /^image\/(jpeg|png|webp|gif|avif)$/

const allowed = (host: string, hosts: readonly string[]): boolean => hosts.some((h) => (h.startsWith('.') ? host.endsWith(h) : host === h))

/**
 * The only door from the previews to the network, open on the hosts of one site.
 * No cookies and not from which page, so the site does not know whose account it is. That somebody asks from this app, it does know: browsers always say it.
 */
export function door(site: Pick<Site, 'answers' | 'pictures'>, get: Fetch = (a, i) => fetch(a, i), patience = PATIENCE): { ask: Ask; picture(address: string): Promise<Blob> } {
  async function take(address: string, hosts: readonly string[], limit: number, good: (type: string) => boolean): Promise<Blob> {
    const u = new URL(address)
    if (u.protocol !== 'https:' || u.port || u.username || u.password || !allowed(u.hostname, hosts)) throw new Error(`${u.host} is not to be asked`)
    // a redirect could lead to a host that is not in the list
    const r = await get(u.href, { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', signal: AbortSignal.timeout(patience) })
    const type = (r.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase()
    if (!r.ok || !r.body || !good(type) || Number(r.headers.get('Content-Length')) > limit) { void r.body?.cancel().catch(() => {}); throw new Error(`${u.host}: ${r.status} ${type}`) }
    // counted while it arrives: the length it declares may be missing or false
    const parts: Uint8Array<ArrayBuffer>[] = [], reader = r.body.getReader()
    let size = 0
    for (let p = await reader.read(); !p.done; p = await reader.read()) {
      if ((size += p.value.length) > limit) { void reader.cancel().catch(() => {}); throw new Error(`${u.host}: too big`) }
      parts.push(p.value)
    }
    if (!size) throw new Error(`${u.host}: nothing`)
    return new Blob(parts, { type })
  }
  return {
    ask: async (address) => JSON.parse(await (await take(address, site.answers, LONGEST_ANSWER, () => true)).text()) as unknown,
    picture: (address) => take(address, site.pictures, BIGGEST_PICTURE, (type) => PICTURE.test(type)),
  }
}
