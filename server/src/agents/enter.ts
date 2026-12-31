import { little } from '../bytes.ts'
import type { Env } from '../env.ts'
import { Refusal } from '../refusal.ts'
import { close, reopen, seconds, type Asked } from './carried.ts'
import { client, isLocal } from './client.ts'
import { drawn, question, sorry } from './page.ts'
import { FIRST, places } from './storages.ts'

export const READ = 'spaces:read', WRITE = 'spaces:write'
/** How long one may take to answer, here and in the window of the storage. */
const TIME = 600
/** A code has to be used at once. */
const FRESH = 60

/** Tells this browser from any other, for as long as it takes to come in. Only this server reads it, and no other site can write it. */
const COOKIE = '__Host-enter'
const browser = (q: Request): string | null => new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]{32})(?:;|$)`).exec(q.headers.get('Cookie') ?? '')?.[1] ?? null
const cookie = (v: string, lasts: number): string => `${COOKIE}=${v}; Path=/; Max-Age=${lasts}; Secure; HttpOnly; SameSite=Lax`
/** What the person has said yes to closes in another way: our page cannot be skipped by sending back what it was asked with. */
const YES = 'yes'

/** Back to the agent, with an answer. The cookie stays for its ten minutes: another agent may be asking in the next window. `iss` says who is answering, so that one server cannot be taken for another. */
function goBack(own: string, a: Asked, more: Record<string, string>): Response {
  const u = new URL(a.to)
  for (const [k, v] of Object.entries({ ...more, ...(a.state !== null && { state: a.state }), iss: own })) u.searchParams.set(k, v)
  return new Response(null, { status: 302, headers: { Location: u.href } })
}

/**
 * The agent sends the person here. What is wrong is said here and not to the agent: until somebody has seen who asks, nobody is sent anywhere,
 * or our address could be used to lead people elsewhere.
 */
export async function ask(q: Request, env: Env, own: string): Promise<Response> {
  const a = new URL(q.url).searchParams, id = a.get('client_id'), to = a.get('redirect_uri'), state = a.get('state'), challenge = a.get('code_challenge') ?? ''
  const twice = [...a.keys()].some((k) => k !== 'resource' && a.getAll(k).length > 1)
  if (twice || a.get('response_type') !== 'code' || a.get('code_challenge_method') !== 'S256' || !/^[\w-]{43}$/.test(challenge) || (state !== null && state.length > 1024) || !a.getAll('resource').every((r) => isOurs(r, own))) return sorry(q, 'agentUnknown')
  const scope = a.get('scope'), write = !scope?.trim() || scope.split(' ').includes(WRITE), mine = browser(q) ?? drawn()
  let who, closed
  try {
    who = await client(id, to, own)
    closed = await close(env, own, 'agent-ask', { client: id!, to: to!, state, challenge, write, until: seconds() + TIME }, mine)
  } catch { return sorry(q, 'agentUnknown') }
  const u = new URL(to!), page = await question(q, { client: who, write, back: u.host, here: isLocal(u), origins: [places[FIRST]!.site, u.origin], closed })
  page.headers.append('Set-Cookie', cookie(mine, TIME))
  return page
}

/** The address of what they want to use: ours, whole, or only the site. */
export const isOurs = (r: string, own: string): boolean => [`${own}/mcp`, own].includes(r.replace(/\/$/, ''))

/** The person has answered. */
export async function answered(q: Request, env: Env, own: string, form: URLSearchParams): Promise<Response> {
  const mine = browser(q), a = mine && await reopen(env, own, 'agent-ask', form.get('ask'), mine), say = form.get('say')
  if (!a || a.until < seconds()) return sorry(q, 'agentLate')
  if (say !== 'read' && say !== 'write') return goBack(own, a, { error: 'access_denied' })
  const state = await close(env, own, 'agent-ask', { ...a, write: a.write && say === 'write' }, `${mine} ${YES}`)
  return new Response(null, { status: 303, headers: { Location: places[FIRST]!.window(env, `${own}/agents/back`, state) } })
}

/** The storage sends the person back here, and from here to the agent, with a code. */
export async function back(q: Request, env: Env, own: string): Promise<Response> {
  const p = new URL(q.url).searchParams, mine = browser(q), a = mine && await reopen(env, own, 'agent-ask', p.get('state'), `${mine} ${YES}`)
  if (!a || a.until < seconds()) return sorry(q, 'agentLate')
  const code = p.has('error') ? null : places[FIRST]!.code(p)
  if (!code) return goBack(own, a, { error: 'access_denied' })
  return goBack(own, a, { code: await close(env, own, 'agent-code', { grant: env.GRANTS.newUniqueId().toString(), client: a.client, place: FIRST, write: a.write, to: a.to, challenge: a.challenge, code, until: seconds() + FRESH }) })
}

export async function form(q: Request): Promise<URLSearchParams> {
  const s = /^application\/x-www-form-urlencoded\b/i.test(q.headers.get('Content-Type') ?? '') ? await little(q.body, 16_384) : null
  if (s === null) throw new Refusal('bad')
  return new URLSearchParams(s)
}
