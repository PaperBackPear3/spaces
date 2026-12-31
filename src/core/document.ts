import { words } from './words.ts'

/**
 * A document is a set of objects made of fields, and for each field the last write wins.
 * Merging two copies gives the same result in any order and any number of times:
 * that is why a storage provider can be dumb (read, write) and two people can still write together.
 */
export type Json = null | boolean | number | string | Json[] | { [k: string]: Json }
/** Time, counter and author, written so that alphabetical order is time order. */
export type Stamp = string
export type Field = [value: Json, stamp: Stamp]
export type Fields = Record<string, Field>

export interface Doc {
  format: 1
  id: string
  objects: Record<string, Fields>
}

/** An object as the rest of the app reads it: values only. A field cannot be taken away, so `null` means that it is not there. */
export type Obj = { readonly id: string; readonly type: string } & { readonly [field: string]: Json | undefined }

export const DELETED = '_deleted'
/** The object of a shared space with the key of what is told to the others (`passing.ts`). It is not drawn, not copied and not in a backup. */
export const LOCK = 'lock'
/** How the notes of `src/map/ties.ts` begin. */
export const TIE = 'at_'
export const isId = (id: string): boolean => /^[0-9a-f]{20}$/.test(id)
export const newId = (): string => crypto.randomUUID().replaceAll('-', '').slice(0, 20)
export const newDoc = (id: string): Doc => ({ format: 1, id, objects: {} })

export class Clock {
  #ms = 0
  #n = 0
  readonly author: string
  readonly now: () => number
  constructor(author: string, now: () => number = Date.now) { this.author = author; this.now = now }

  tick(): Stamp {
    const t = this.now()
    if (t > this.#ms) { this.#ms = t; this.#n = 0 } else this.#n++
    return `${this.#ms.toString(36).padStart(9, '0')}-${this.#n.toString(36).padStart(4, '0')}-${this.author}`
  }

  /** A device whose clock is behind must still write "after" what it has just seen. */
  seen(stamp: Stamp): void {
    const [ms, n] = stamp.split('-'), t = parseInt(ms ?? '', 36), k = parseInt(n ?? '', 36)
    if (!(t >= 0 && k >= 0)) return
    if (t > this.#ms) { this.#ms = t; this.#n = k } else if (t === this.#ms && k > this.#n) this.#n = k
  }
}

/** The fields of a thing, made if it is not there. The name comes from a file that others write: one that every JavaScript object has already, as `constructor`, is not there. */
const fieldsOf = (d: Doc, id: string): Record<string, Field> => (Object.hasOwn(d.objects, id) ? d.objects[id]! : (d.objects[id] = {}))

/** Brings into `a` everything that is newer in `b`. Tells whether anything changed. */
export function merge(a: Doc, b: Doc): boolean {
  let changed = false
  for (const [id, fields] of Object.entries(b.objects)) {
    const mine = fieldsOf(a, id)
    for (const [k, f] of Object.entries(fields)) {
      const m = mine[k]
      if (!m || f[1] > m[1]) { mine[k] = f; changed = true }
    }
  }
  return changed
}

const DAY = 86_400_000
/** What was deleted this long ago is not coming back: undoing lasts half a minute, and a device left in a drawer a few weeks. */
export const KEPT_DAYS = 30
/** What is still needed of something deleted: that it was, what it was, and for a space only looked at, that it is not mine to send. */
const STAYS = new Set([DELETED, 'type', 'watch'])

/**
 * Takes away the contents of what was deleted long ago, and leaves the sign that it was: without it, a device left behind would bring it back.
 * Everybody does the same on what they read, so nobody has to write anything just for this.
 */
export function compact(d: Doc, now: number): void {
  const old = Math.max(0, now - KEPT_DAYS * DAY).toString(36).padStart(9, '0')
  for (const id in d.objects) {
    const fields = d.objects[id]!, gone = fields[DELETED]
    if (gone?.[0] !== true || gone[1] >= old) continue
    // what was written after deleting it is somebody's news, and stays
    for (const k in fields) if (!STAYS.has(k) && fields[k]![1] <= gone[1]) delete fields[k]
  }
}

export function write(d: Doc, clock: Clock, id: string, values: Record<string, Json>): void {
  const fields = fieldsOf(d, id)
  for (const [k, v] of Object.entries(values)) fields[k] = [v, clock.tick()]
}

export function read(d: Doc, id: string): Obj | undefined {
  const fields = d.objects[id]
  if (!fields || fields[DELETED]?.[0] || typeof fields['type']?.[0] !== 'string') return undefined
  const o: Record<string, Json> = { id }
  for (const k in fields) if (k !== 'id' && fields[k]![0] !== null) o[k] = fields[k]![0]
  return o as Obj
}

export function validate(x: unknown): Doc {
  const d = x as Doc
  if (typeof d !== 'object' || d === null || typeof d.id !== 'string' || typeof d.objects !== 'object' || d.objects === null) throw new Error(words.unreadable)
  if (d.format !== 1) throw new Error(words.fromNewerVersion)
  // a name that JavaScript takes for something else: whoever writes it wants to break things
  for (const o of [d.objects, ...Object.values(d.objects)]) if (Object.hasOwn(o, '__proto__')) delete (o as Record<string, unknown>)['__proto__']
  for (const fields of Object.values(d.objects)) for (const f of Object.values(fields)) if (!Array.isArray(f) || typeof f[1] !== 'string') throw new Error(words.damaged)
  return d
}
