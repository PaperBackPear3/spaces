import { TIE } from './backup.ts'
import { DELETED, LOCK, type Doc, type Json, type Stamp } from './document.ts'

/**
 * Two accounts that were mixed on one device, before it was written whose things are (`whose.ts`). The map of one went into the other's, with who they were:
 * the name, the colour, and the identifier with which one marks a day or takes a side in a game. Here it is seen, and put right as far as it can be told.
 */

/** Which account was using the device that wrote this, or `undefined` when it cannot be told. The first time each account connects, the map says whose its file is, and on which device. */
function ownerOf(at: Stamp, owners: readonly { readonly by: string; readonly at: Stamp }[]): string | undefined {
  const there = owners.filter((o) => author(o.at) === author(at)), first = there[0], next = there.find((o) => o.by !== first?.by)
  return first && (!next || at < next.at) ? first.by : undefined
}
const author = (at: Stamp): string => at.split('-').slice(2).join('-')

/** The same on all the devices of an account, so that two of them putting it right give the same answer; and it can be told that it has been done. */
async function own(account: string): Promise<string> {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`spaces ${account}`)))
  return [...b.subarray(0, 4)].map((x) => x.toString(16).padStart(2, '0')).join('')
}

/**
 * What to change in `me` on the map of `account`. Nothing at all for who was never mixed: the file of a map is never of somebody else, so only then does it name another person.
 * Of the two the one who came first stays as they are, with their marks and their games.
 */
export async function mend(map: Doc | undefined, account: string): Promise<Record<string, Json>> {
  const all = map?.objects ?? {}, me = all['me']
  const owners = Object.keys(all).filter((id) => id.startsWith(TIE) && all[id]!['doc']?.[0] === map!.id).flatMap((id) => { const f = all[id]!['by']; return f && f[0] !== '?' ? [{ by: String(f[0]), at: f[1] }] : [] }).sort((a, b) => (a.at < b.at ? -1 : 1))
  if (!me || !owners.some((o) => o.by !== account)) return {}
  const fix: Record<string, Json> = {}, who = me['who'], mine = await own(account)
  if (who && who[0] !== mine && (ownerOf(who[1], owners) ?? owners[0]!.by) !== account) fix['who'] = mine
  for (const k of ['name', 'color']) { const f = me[k], o = f?.[0] ? ownerOf(f[1], owners) : undefined; if (o !== undefined && o !== account) fix[k] = null }
  return fix
}

/** Something is in `a` that `b` does not have, or has older. What is gone from both does not count, nor how the others are called, nor the key they talk with. */
export function onlyIn(a: Doc, b: Doc): boolean {
  return Object.entries(a.objects).some(([id, fields]) => {
    const there = b.objects[id]
    if (id === LOCK || id.startsWith('person_') || (fields[DELETED]?.[0] && (!there || there[DELETED]?.[0]))) return false
    return Object.entries(fields).some(([k, f]) => !there?.[k] || there[k][1] < f[1])
  })
}

/** Takes out of `a` what was written before `at` and is not in `b`, or is older there. Tells whether there was any. */
export function without(a: Doc, b: Doc, at: Stamp): boolean {
  let any = false
  for (const [id, fields] of Object.entries(a.objects)) {
    for (const [k, f] of Object.entries(fields)) { const t = b.objects[id]?.[k]; if (f[1] < at && (!t || t[1] < f[1])) { delete fields[k]; any = true } }
    if (!Object.keys(fields).length) delete a.objects[id]
  }
  return any
}
