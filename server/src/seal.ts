import { fromBase64, text, toBase64, utf8 } from './bytes.ts'
import { Refusal } from './refusal.ts'

export interface Keys { readonly SEAL_WITH: string; readonly SEAL_KEY_A?: string; readonly SEAL_KEY_B?: string }

/** What it is for: something sealed for one purpose does not open for another. */
type Purpose = 'sign-in' | 'hands' | 'agent-ask' | 'agent-code' | 'agent-access' | 'agent-refresh'
type Slot = 'A' | 'B'
const slot = (s: string): s is Slot => s === 'A' || s === 'B'

/** The longest that is opened. */
const LONG = 4000

/** Two places for the key, so that it can be changed without anybody noticing: the new one in the free place, then SEAL_WITH, then the old one goes. */
async function key(env: Keys, at: Slot, purpose: Purpose): Promise<CryptoKey> {
  let raw
  try { raw = fromBase64((at === 'A' ? env.SEAL_KEY_A : env.SEAL_KEY_B) ?? '') } catch { throw new Refusal('off') }
  // a short key would work, and protect nothing
  if (raw.length !== 32) throw new Refusal('off')
  const base = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: utf8(`spaces ${purpose} 1`) }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

/** Is there a key to seal with? */
export const canSeal = async (env: Keys): Promise<boolean> => slot(env.SEAL_WITH) && key(env, env.SEAL_WITH, 'hands').then(() => true, () => false)

/** Closes `content` so that only this server can read it, and only together with the same `bound`, which is not secret and is not inside. */
export async function seal(env: Keys, purpose: Purpose, content: string, bound: string): Promise<string> {
  const at = env.SEAL_WITH
  if (!slot(at)) throw new Refusal('off')
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const closed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8(`${at}|${bound}`) }, await key(env, at, purpose), utf8(content))
  const box = toBase64(new Uint8Array(closed))
  // it is better to say it now than when it does not open
  if (box.length > LONG) throw new Refusal('bad')
  return `${at}.${toBase64(iv)}.${box}`
}

/** `null` when it was not sealed by us, for this, with this `bound`, or with a key that is gone. */
export async function open(env: Keys, purpose: Purpose, sealed: string, bound: string): Promise<string | null> {
  const m = /^([AB])\.([\w-]{16})\.([\w-]{22,})$/.exec(sealed)
  if (!m || m[3]!.length > LONG) return null
  const at = m[1] as Slot
  // the place may be empty: what it had sealed is over
  if (!(at === 'A' ? env.SEAL_KEY_A : env.SEAL_KEY_B)) return null
  const k = await key(env, at, purpose)
  try { return text(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(m[2]!), additionalData: utf8(`${at}|${bound}`) }, k, fromBase64(m[3]!))) } catch { return null }
}

/** Sealed with a key that is on its way out. */
export const old = (env: Keys, sealed: string): boolean => !sealed.startsWith(`${env.SEAL_WITH}.`)
