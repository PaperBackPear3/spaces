import type { Env } from '../env.ts'
import { Refusal } from '../refusal.ts'
import { old, open, seal } from '../seal.ts'
import { holder } from './proof.ts'

export const TOKEN = 'https://oauth2.googleapis.com/token', REVOKE = 'https://oauth2.googleapis.com/revoke'
export const SCOPE = 'https://www.googleapis.com/auth/drive.file'

/** What the page gets: the short permission it already had, and a sealed box that only this server opens and only that device can use. */
export interface Granted { readonly token: string; readonly seconds: number; readonly kept?: string; readonly nonce?: string }

interface Answer { access_token?: unknown; expires_in?: unknown; scope?: unknown; refresh_token?: unknown; error?: unknown }

export const configured = (env: Env): boolean => !!env.GOOGLE_CLIENT_ID && !!env.GOOGLE_CLIENT_SECRET

/** The box is closed for this app and for the key of one device. */
const bound = (env: Env, device: string): string => `${env.GOOGLE_CLIENT_ID}|${device}`

async function ask(url: string, body: Record<string, string>, proof?: string): Promise<{ r: Response; a: Answer }> {
  try {
    const r = await fetch(url, {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10_000), body: new URLSearchParams(body).toString(),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...(proof && { DPoP: proof }) },
    })
    return { r, a: await r.json<Answer>().catch(() => ({})) }
  } catch { throw new Refusal('busy') }
}

/** Google's answer about a permission, or why there is none. Its own words stay here. */
async function grant(env: Env, proof: string | undefined, more: Record<string, string>): Promise<{ given: Granted; refresh?: string }> {
  const { r, a } = await ask(TOKEN, { client_id: env.GOOGLE_CLIENT_ID!, client_secret: env.GOOGLE_CLIENT_SECRET!, ...more }, proof)
  const nonce = r.headers.get('DPoP-Nonce') ?? undefined
  if (!r.ok) {
    if (a.error === 'use_dpop_nonce' && nonce) throw new Refusal('nonce', { nonce })
    if (a.error === 'invalid_grant' || a.error === 'admin_policy_enforced') throw new Refusal('ended')
    // our own name or secret is wrong: for the app it is as if this part were not there
    if (a.error === 'invalid_client' || a.error === 'unauthorized_client') throw new Refusal('off')
    throw new Refusal(r.status === 429 || r.status >= 500 ? 'busy' : 'bad')
  }
  if (typeof a.access_token !== 'string' || typeof a.expires_in !== 'number') throw new Refusal('busy')
  if (!String(a.scope ?? '').split(' ').includes(SCOPE)) throw new Refusal('scope')
  return { given: { token: a.access_token, seconds: a.expires_in, ...(nonce && { nonce }) }, ...(typeof a.refresh_token === 'string' && { refresh: a.refresh_token }) }
}

const seconds = (): number => Math.floor(Date.now() / 1000)

/** The person has just said yes in Google's window: `back` is where Google thinks it has sent them. */
export async function start(env: Env, { code, proof }: Record<string, unknown>, back: string): Promise<Granted> {
  if (typeof code !== 'string' || !code || code.length > 1024) throw new Refusal('bad')
  const device = await holder(proof, { url: TOKEN, code, now: seconds() })
  const { given, refresh } = await grant(env, proof as string, { grant_type: 'authorization_code', code, redirect_uri: back })
  // without the long one it is what the app had before: an hour
  return refresh ? { ...given, kept: await seal(env, 'sign-in', refresh, bound(env, device)) } : given
}

/** `allowed` counts how often each device asks. */
export async function renew(env: Env, { kept, proof }: Record<string, unknown>, allowed: (device: string) => Promise<void>): Promise<Granted> {
  const { refresh, device } = await unseal(env, kept, proof, TOKEN)
  await allowed(device)
  const { given, refresh: newer } = await grant(env, proof as string, { grant_type: 'refresh_token', refresh_token: refresh })
  return newer || old(env, kept as string) ? { ...given, kept: await seal(env, 'sign-in', newer ?? refresh, bound(env, device)) } : given
}

/** Google forgets every permission this person gave to the app, on every device. */
export async function end(env: Env, { kept, proof }: Record<string, unknown>, allowed: (device: string) => Promise<void>): Promise<void> {
  const { refresh, device } = await unseal(env, kept, proof, REVOKE)
  await allowed(device)
  const { r, a } = await ask(REVOKE, { token: refresh })
  // already over is what was wanted
  if (!r.ok && a.error !== 'invalid_token') throw new Refusal('busy')
}

async function unseal(env: Env, kept: unknown, proof: unknown, url: string): Promise<{ refresh: string; device: string }> {
  if (typeof kept !== 'string') throw new Refusal('bad')
  const device = await holder(proof, { url, now: seconds() }), refresh = await open(env, 'sign-in', kept, bound(env, device))
  // of another device, or sealed with a key that is gone: either way nobody can use it any more
  if (refresh === null) throw new Refusal('ended')
  return { refresh, device }
}

/**
 * The same two exchanges for who has no device to sign with: an agent (`src/agents`). Google's words stay here for them too.
 * The long permission is not tied to anything of ours, so whoever holds it has to be somebody we can put out: see `agents/grant.ts`.
 */
export async function startPlain(env: Env, code: string, back: string): Promise<{ given: Granted; refresh: string }> {
  const { given, refresh } = await grant(env, undefined, { grant_type: 'authorization_code', code, redirect_uri: back })
  if (!refresh) throw new Refusal('ended')
  return { given, refresh }
}
export const renewPlain = async (env: Env, refresh: string): Promise<Granted> => (await grant(env, undefined, { grant_type: 'refresh_token', refresh_token: refresh })).given
