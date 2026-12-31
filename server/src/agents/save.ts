import { Clock, merge, newDoc, write, type Doc, type Json } from '../../../src/core/document.ts'
import { Refusal } from '../refusal.ts'
import type { Shelf } from './shelf.ts'

const TRIES = 5
/** Two that write over each other do not try again at the same moment. */
const APART = 500
/** Somebody who had read just before may write just after, over what was written here. It is looked at again when they have certainly finished. */
const LATER = [4_000, 9_000]

export interface Around {
  /** Tells who is in the space. */
  news(): Promise<void>
  /** For what goes on after the answer. */
  later(f: () => Promise<void>): void
  /** An agent may ask for many things at the same moment: they are done one after the other. */
  alone(f: () => Promise<void>): Promise<void>
  wait?(ms: number): Promise<void>
}

/** Everything of `patch` is in `d`, or something newer. */
const has = (d: Doc, patch: Doc): boolean => Object.entries(patch.objects).every(([id, fields]) => Object.entries(fields).every(([k, f]) => { const there = d.objects[id]?.[k]; return !!there && there[1] >= f[1] }))

/**
 * Writes in a space, so that nothing is lost. A device keeps its own copy and puts back what it does not find; here nothing is kept, so it is read again after
 * writing, and written again if it is not there. The marks of when it was written stay the same: written twice, it is still one thing.
 * `edit` says what to change after seeing what there is.
 */
export async function save(shelf: Shelf, id: string, author: string, edit: (d: Doc) => Readonly<Record<string, Record<string, Json>>>, { news, later, alone, wait = (ms) => new Promise((ok) => { setTimeout(ok, ms) }) }: Around): Promise<void> {
  const patch = newDoc(id)
  const put = async (d: Doc | null): Promise<void> => {
    for (let n = 0; n < TRIES; n++) {
      if (!d) throw new Refusal('no')
      if (has(d, patch)) return
      if (n) { await wait(Math.random() * APART * n); d = await shelf.read(id); if (!d) throw new Refusal('no') }
      merge(d, patch); await shelf.write(d)
      d = await shelf.read(id)
    }
    if (!d || !has(d, patch)) throw new Refusal('busy')
  }
  await alone(async () => {
    const d = await shelf.read(id)
    if (!d) throw new Refusal('no')
    const clock = new Clock(author)
    // who wrote last may have a clock that runs ahead: what is written now comes after
    for (const fields of Object.values(d.objects)) for (const f of Object.values(fields)) clock.seen(f[1])
    for (const [o, values] of Object.entries(edit(d))) write(patch, clock, o, values)
    // a mark that nothing can come after, made by hand: what is written would be lost, and nobody would say it
    if (Object.entries(patch.objects).some(([o, fields]) => Object.hasOwn(d.objects, o) && Object.entries(fields).some(([k, f]) => (d.objects[o]![k]?.[1] ?? '') >= f[1]))) throw new Refusal('no')
    await put(d)
  })
  if (!Object.keys(patch.objects).length) return
  await news()
  later(async () => {
    for (const ms of LATER) {
      await wait(ms)
      // the storage may be busy just now: there is still the next look
      try { await alone(async () => { const d = await shelf.read(id); if (d && !has(d, patch)) { await put(d); await news() } }) } catch { /* at the next */ }
    }
  })
}
