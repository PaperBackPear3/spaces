import { sha256 } from '../bytes.ts'
import type { Env } from '../env.ts'
import { Refusal } from '../refusal.ts'
import { open, seal } from '../seal.ts'
import { storages } from './storages.ts'

/** How long one may stay before the storage is asked again: it is also how long whoever was put out can still be there. */
export const STAY = 300
/** A ticket has to be used at once. */
const FRESH = 60

export interface Ticket { readonly room: string; readonly person: string; /** Seconds. */ readonly until: number }

/**
 * Asks the storage, and writes on a ticket who it is and where they may be. The permission of the person stops here: it does not reach the room.
 * `news` and `changes` tell the page that this server carries those too: one of before would take them for nonsense, and close.
 */
export async function admit(env: Env, { storage, pass }: Record<string, unknown>): Promise<{ ticket: string; seconds: number; news: true; changes: true }> {
  if (typeof storage !== 'string' || !Object.hasOwn(storages, storage) || typeof pass !== 'object' || !pass) throw new Refusal('bad')
  const { space, person } = await storages[storage]!(pass as Record<string, unknown>)
  const t: Ticket = { room: await sha256(`${storage} ${space}`), person, until: Math.floor(Date.now() / 1000) + STAY }
  return { ticket: await seal(env, 'hands', JSON.stringify(t), ''), seconds: STAY, news: true, changes: true }
}

/** `null` when it is not one of ours, or it is too old to come in with. */
export async function read(env: Env, ticket: string): Promise<Ticket | null> {
  const s = await open(env, 'hands', ticket, '')
  if (!s) return null
  const t = JSON.parse(s) as Ticket
  return t.until - STAY + FRESH < Date.now() / 1000 ? null : t
}
