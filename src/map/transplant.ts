import { newId, read, type Json, type Obj } from '../core/document.ts'
import type { Store } from '../core/store.ts'
import { canTake, keepWith } from './big.ts'
import { keyOf } from './pins.ts'
import { MAP } from './scene.ts'

export interface Place { readonly x: number; readonly y: number; readonly r: number }

/** Its pictures are there, and this person has not asked for them yet: moved without, they would be lost. */
export class NotShown extends Error { readonly doc: string; constructor(doc: string) { super(`the pictures of ${doc} have not been asked for`); this.doc = doc } }

/**
 * Copies a space, with everything inside, to another document: into the space `to`, or out on the map with a document of its own.
 * Everything gets a new id: going back and forth, the same one would find what it had left behind the time before.
 * The original is not touched. It fails, having changed nothing, when a file is not on this device and cannot be fetched, or is big and of somebody else.
 * `anyhow`: better without a picture that is nowhere any more than not at all.
 * Returns the id of the copy. `taken` gets the big files that went along: undoing, they have to be kept again with where they were.
 */
export async function transplant(store: Store, doc: string, id: string, to: { readonly id: string; readonly doc: string } | null, at: Place, taken: string[] = [], anyhow = false): Promise<string> {
  const d = await store.load(doc), space = d && read(d, id)
  if (!d || !space) throw new Error(`${id} is not here`)
  const children = new Map<string, Obj[]>()
  for (const k in d.objects) { const o = k === d.id ? undefined : read(d, k); if (o) { const p = String(o['parent']); (children.get(p) ?? children.set(p, []).get(p)!).push(o) } }
  const inside: Obj[] = [], ids = new Map([[id, newId()]])
  for (const next = [id]; next.length;) for (const o of children.get(next.pop()!) ?? []) if (!ids.has(o.id)) { ids.set(o.id, newId()); inside.push(o); next.push(o.id) }

  const root = ids.get(id)!, target = to?.doc ?? root, refs = new Map<string, string>()
  const big: string[] = []
  for (const o of inside) if (await canTake(store, doc, o['big']) && (!anyhow || await store.far?.large?.mine(o['big'] as string))) big.push(o['big'] as string)
  for (const o of inside as (Obj & { ref?: Json; cover?: Json })[]) for (const k of ['ref', 'cover'] as const) {
    const ref = o[k]
    if (typeof ref !== 'string') continue
    const b = await store.getFile(doc, ref).catch((e) => { if (anyhow) throw e; return null }), hidden = store.far?.photos?.hidden
    if (!anyhow) for (const d of b ? [target] : [doc, target]) if (hidden?.(d)) throw new NotShown(d)
    if (!b && (anyhow || k === 'cover' || o.type === 'link')) continue // a link is a link, and a file a file, even without its picture
    if (!b) throw new Error(`${ref} is not here`)
    refs.set(ref, await store.putFile(target, b))
  }
  // the shape of its edge comes from the first id it had
  const look = space['look'] ?? id, base: Record<string, Json> = { type: 'space', name: space['name'] ?? '', color: space['color'] ?? null, look, ...(space['theme'] && { theme: space['theme'] }) }
  store.change(target, root, to ? { ...base, parent: to.id, ...at } : base)
  for (const { id: old, ...fields } of inside) {
    const o = fields as Record<string, Json>
    store.change(target, ids.get(old)!, { ...o, parent: ids.get(String(o['parent']))!, ...(typeof o['ref'] === 'string' && { ref: refs.get(o['ref']) ?? null }), ...(typeof o['cover'] === 'string' && { cover: refs.get(o['cover']) ?? null }) })
  }
  if (!to) store.change(MAP, root, { type: 'place', look, ...at })
  for (const way of big) keepWith(store, way, target)
  taken.push(...big)
  // the colours only I see, which ones show only their name, and those I keep at hand
  for (const [old, now] of ids) {
    const pin = store.object(MAP, keyOf(old)); if (typeof pin?.['order'] === 'number') store.change(MAP, keyOf(now), { type: 'pin', doc: target, order: pin['order'] })
    const mine = store.object(MAP, `mine_${old}`); if (mine?.['color'] || mine?.['closed']) store.change(MAP, `mine_${now}`, { type: 'mine', color: mine['color'] ?? null, closed: mine['closed'] ?? null })
  }
  return root
}
