import { agents, agentsReady } from './agents/index.ts'
import type { Env } from './env.ts'
import { PROTOCOL } from './hands/room.ts'
import { admit, read } from './hands/ticket.ts'
import { Refusal } from './refusal.ts'
import { canSeal } from './seal.ts'
import { configured, end, renew, start } from './signin/google.ts'

export { Grant } from './agents/grant.ts'
export { Room } from './hands/room.ts'

/** Enough for a code, a box and a signature. */
const BIGGEST = 8192

/**
 * Three parts that do not know each other: staying signed in, the hands, and the agents. Nothing of a person is kept and nothing is written in a log.
 * Whatever goes wrong comes out as one of the words in `refusal.ts`.
 */
export default {
  async fetch(q: Request, env: Env): Promise<Response> {
    const origin = q.headers.get('Origin'), page = pages(env).find((p) => p.origin === origin)
    let r: Response
    try { r = await route(q, env, page) } catch (e) {
      // what broke is not told, here or to anybody: it could have a permission in it
      r = (e instanceof Refusal ? e : new Refusal('busy')).answer()
    }
    if (r.status === 101) return r
    const h = new Headers(r.headers)
    h.set('Cache-Control', 'no-store'); h.set('X-Content-Type-Options', 'nosniff'); h.set('Referrer-Policy', 'no-referrer'); h.set('Vary', 'Origin')
    h.set('Strict-Transport-Security', 'max-age=31536000')
    if (page) h.set('Access-Control-Allow-Origin', page.origin)
    return new Response(r.body, { status: r.status, headers: h })
  },
} satisfies ExportedHandler<Env>

const pages = (env: Env): URL[] => env.PAGES.split(',').flatMap((p) => URL.parse(p.trim()) ?? [])

async function route(q: Request, env: Env, page: URL | undefined): Promise<Response> {
  const { pathname } = new URL(q.url), sealed = await canSeal(env)
  const signIn = env.SIGN_IN === 'on' && sealed && configured(env), hands = env.HANDS === 'on' && sealed, on = agentsReady(env) && sealed
  // the only thing anybody can ask: which parts are on. The owner looks at it, and the app before it chooses which window to open
  if (pathname === '/' && q.method === 'GET') return Response.json({ signIn, hands, agents: on })
  const address = () => allow(env.PER_ADDRESS, network(q.headers.get('CF-Connecting-IP') ?? ''))
  // an agent is not one of our pages: that part says by itself who may ask
  const agent = await agents(q, env, { on, pages: pages(env).map((p) => p.origin), address, agent: (g) => allow(env.PER_AGENT, g) })
  if (agent) return agent
  if (!page) throw new Refusal('page')
  if (q.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type, X-Requested-With', 'Access-Control-Max-Age': '86400' } })
  await address()

  if (pathname === '/hands/room') {
    if (!hands) throw new Refusal('off')
    if (q.headers.get('Upgrade')?.toLowerCase() !== 'websocket') throw new Refusal('bad')
    const [name, ticket] = (q.headers.get('Sec-WebSocket-Protocol') ?? '').split(',').map((s) => s.trim())
    const t = name === PROTOCOL && ticket ? await read(env, ticket) : null
    if (!t) throw new Refusal('no')
    return env.ROOMS.get(env.ROOMS.idFromName(t.room)).fetch('https://room/', { headers: { Upgrade: 'websocket', 'x-ticket': JSON.stringify(t) } })
  }

  // a form of another site can neither send this type nor this header without asking first, and it is told no
  if (q.method !== 'POST' || q.headers.get('Content-Type') !== 'application/json' || q.headers.get('X-Requested-With') !== 'XmlHttpRequest') throw new Refusal('page')
  const device = (id: string) => allow(env.PER_DEVICE, id)
  switch (pathname) {
    case '/sign-in/start': { if (!signIn) throw new Refusal('off'); const b = await body(q); return Response.json(await start(env, b, b['page'] === true ? page.href : page.origin)) }
    case '/sign-in/renew': if (!signIn) throw new Refusal('off'); return Response.json(await renew(env, await body(q), device))
    case '/sign-in/end': if (!signIn) throw new Refusal('off'); await end(env, await body(q), device); return new Response(null, { status: 204 })
    case '/hands/ticket': if (!hands) throw new Refusal('off'); return Response.json(await admit(env, await body(q)))
    default: throw new Refusal('bad')
  }
}

async function allow(limit: RateLimit, key: string): Promise<void> { if (!(await limit.limit({ key })).success) throw new Refusal('slow') }

/** One home has a whole block of the newer addresses: counted one by one, there would be no limit. */
function network(ip: string): string {
  if (!ip.includes(':')) return ip
  const [start = '', end = ''] = ip.split('::'), a = start.split(':').filter(Boolean), b = end.split(':').filter(Boolean)
  return [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b].slice(0, 4).map((x) => parseInt(x, 16).toString(16)).join(':')
}

async function body(q: Request): Promise<Record<string, unknown>> {
  const size = Number(q.headers.get('Content-Length') ?? NaN)
  if (!(size <= BIGGEST)) throw new Refusal('bad')
  let b: unknown
  try { b = await q.json() } catch { throw new Refusal('bad') }
  if (typeof b !== 'object' || !b || Array.isArray(b)) throw new Refusal('bad')
  return b as Record<string, unknown>
}
