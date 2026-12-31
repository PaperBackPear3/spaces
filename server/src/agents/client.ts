import { little } from '../bytes.ts'
import { Refusal } from '../refusal.ts'

/** Which agent it is, as its own page says. */
export interface Client { readonly name: string; readonly site: string }

/** Far more than the ones that exist: Claude's is 350 letters. */
const BIGGEST = 16_384

const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]'])
/** A program on the person's computer: the only one that may be reached without a certificate. */
export const isLocal = (u: URL): boolean => u.protocol === 'http:' && LOCAL.has(u.hostname)

/** The address with which an agent presents itself: a page of a real site, and nothing that could lead elsewhere. */
export function address(id: unknown, own: string): URL | null {
  if (typeof id !== 'string' || id.length > 512) return null
  const u = URL.parse(id)
  // written in the only way it can be written: no name and password, no port, no `..`, no question, no `#`
  if (!u || u.href !== id || u.protocol !== 'https:' || u.username || u.password || u.port || u.search || u.hash || u.pathname === '/') return null
  // a number, a name of a local network, or ourselves
  return /^[\d.]+$/.test(u.hostname) || u.hostname.startsWith('[') || !/\.[a-z][a-z\d-]*$/.test(u.hostname) || /\.(local|localhost|internal|test|invalid|onion)$/.test(u.hostname) || u.host === new URL(own).host ? null : u
}

/** Whether it is one of those the agent has written on its page: the same, letter by letter. A program on a computer takes the port that is free, so that is not looked at. */
export function goesBack(to: unknown, all: readonly unknown[]): boolean {
  if (typeof to !== 'string' || to.length > 1024) return false
  const u = URL.parse(to)
  if (!u || u.hash || u.username || u.password || (u.protocol !== 'https:' && !isLocal(u))) return false
  // it is written in a header too, where some signs that may be in a name mean something else
  if (!isLocal(u)) return /^[a-z\d.-]+$/.test(u.hostname) && all.includes(to)
  return all.some((a) => { const b = typeof a === 'string' ? URL.parse(a) : null; return !!b && isLocal(b) && b.hostname === u.hostname && b.pathname === u.pathname && b.search === u.search })
}

/** A name in a title: one line, short, without the signs that turn the writing around or cannot be seen. */
const plain = (s: string): string => [...s.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, 40).join('')

/** Reads the page of an agent, and checks that it may be sent back to `to`. */
export async function client(id: unknown, to: unknown, own: string): Promise<Client> {
  const u = address(id, own)
  if (!u) throw new Refusal('bad')
  let d: Record<string, unknown>
  try {
    const r = await fetch(u.href, { redirect: 'manual', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(5_000) })
    if (r.status !== 200 || !/^application\/([\w.-]+\+)?json\b/i.test(r.headers.get('Content-Type') ?? '')) throw new Refusal('bad')
    d = JSON.parse(await little(r.body, BIGGEST) ?? '') as Record<string, unknown>
  } catch { throw new Refusal('bad') }
  if (typeof d !== 'object' || !d || d['client_id'] !== id || !Array.isArray(d['redirect_uris']) || 'client_secret' in d || !goesBack(to, d['redirect_uris'] as unknown[])) throw new Refusal('bad')
  return { name: (typeof d['client_name'] === 'string' && plain(d['client_name'])) || u.hostname, site: u.hostname }
}
