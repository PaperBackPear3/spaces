import { sha256 } from '../bytes.ts'
import type { Env } from '../env.ts'
import { Refusal } from '../refusal.ts'
import { close, reopen, seconds, type Access, type Refresh } from './carried.ts'
import { READ, WRITE, isOurs } from './enter.ts'
import type { Grant } from './grant.ts'
import { places, type Short } from './storages.ts'

/** At most, whatever the storage says; and a little less than it says, so that it does not end halfway. */
const LASTS = 3600, MARGIN = 60

/** An answer in the words of OAuth: agents know these and no others. */
export const no = (error: string, status = 400): Response => Response.json({ error }, { status })

/** The name was drawn by us and closed in a box, so it is always a good one. */
export const grantOf = (env: Env, name: string): DurableObjectStub<Grant> => env.GRANTS.get(env.GRANTS.idFromString(name))
export const scopeOf = (write: boolean): string => (write ? `${READ} ${WRITE}` : READ)

async function given(env: Env, own: string, { grant, client, place, write }: Omit<Access, 'token' | 'until'>, short: Short, long: string, turn: number): Promise<Response> {
  const lasts = Math.max(MARGIN, Math.min(LASTS, short.seconds) - MARGIN), common = { grant, client, place, write }
  const [access, refresh] = await Promise.all([
    close(env, own, 'agent-access', { ...common, token: short.token, until: seconds() + lasts }),
    close(env, own, 'agent-refresh', { ...common, long, turn }),
  ])
  return Response.json({ access_token: access, token_type: 'Bearer', expires_in: lasts, refresh_token: refresh, scope: scopeOf(write) })
}

/** A code, or a renewal, against what the agent uses for the next hour. */
export async function token(env: Env, own: string, f: URLSearchParams, allow: (grant: string) => Promise<void>): Promise<Response> {
  const client = f.get('client_id'), what = f.get('grant_type')
  if (!f.getAll('resource').every((r) => isOurs(r, own))) return no('invalid_target')
  if (what === 'authorization_code') return first(env, own, f, client, allow)
  if (what === 'refresh_token') return again(env, own, f, client, allow)
  return no('unsupported_grant_type')
}

async function first(env: Env, own: string, f: URLSearchParams, client: string | null, allow: (grant: string) => Promise<void>): Promise<Response> {
  const c = await reopen(env, own, 'agent-code', f.get('code')), verifier = f.get('code_verifier') ?? '', to = f.get('redirect_uri')
  if (!c || c.until < seconds() || c.client !== client || (to !== null && to !== c.to)) return no('invalid_grant')
  // only who has asked knows what this comes from
  if (!/^[\w.~-]{43,128}$/.test(verifier) || await sha256(verifier) !== c.challenge) return no('invalid_grant')
  await allow(c.grant)
  const grant = grantOf(env, c.grant)
  // used twice, somebody has a copy
  if (!await grant.fresh()) { await grant.end(); return no('invalid_grant') }
  // the storage first: for a code that it does not know nothing is written
  const s = await places[c.place]!.start(env, c.code, `${own}/agents/back`), turn = await grant.begin()
  return turn === null ? no('invalid_grant') : given(env, own, c, s, s.long, turn)
}

async function again(env: Env, own: string, f: URLSearchParams, client: string | null, allow: (grant: string) => Promise<void>): Promise<Response> {
  const r = await reopen(env, own, 'agent-refresh', f.get('refresh_token'))
  if (!r || (client !== null && r.client !== client)) return no('invalid_grant')
  // counted apart from what it asks for, or an agent that has a lot to do could not stay in
  await allow(`renew ${r.grant}`)
  const grant = grantOf(env, r.grant)
  if (!await grant.good()) return no('invalid_grant')
  let s
  // the storage first: if it does not answer, the agent can try again with the same one
  try { s = await places[r.place]!.renew(env, r.long) } catch (e) { if (e instanceof Refusal && e.why === 'ended') await grant.end(); throw e }
  const turn = await grant.next(r.turn)
  return turn === null ? no('invalid_grant') : given(env, own, r, s, r.long, turn)
}

/**
 * The agent has been disconnected. Only this one: Google can take back a permission only from the whole app, on every device, so it is not asked to.
 * What the agent has is worth nothing from now on, because it opens only here. Whatever it sends, it is told the same.
 */
export async function end(env: Env, own: string, f: URLSearchParams): Promise<Response> {
  const t = f.get('token'), b: Refresh | Access | null = await reopen(env, own, 'agent-refresh', t) ?? await reopen(env, own, 'agent-access', t), client = f.get('client_id')
  if (b && (client === null || client === b.client)) await grantOf(env, b.grant).end()
  return new Response(null, { status: 200 })
}
