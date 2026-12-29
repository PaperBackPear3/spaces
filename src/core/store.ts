import type { Person, StorageProvider, Version } from '../ports/storage.ts'
import { DELETED, merge, newDoc, newId, read, write, type Clock, type Doc, type Json, type Obj } from './document.ts'

/**
 * Keeps documents in memory, saves them on the device at once and, when there is one, aligns them with a far storage.
 * The app never waits for the network: it reads and writes here, the rest happens later.
 */
export class Store {
  #docs = new Map<string, Doc>()
  #people = new Map<string, readonly Person[]>()
  #dirty = new Set<string>()
  #known = new Map<string, Version>()
  #timer: ReturnType<typeof setTimeout> | undefined
  #queue: Promise<void> = Promise.resolve()
  readonly near: StorageProvider
  readonly clock: Clock
  far: StorageProvider | null = null
  /** Something changed: time to redraw. */
  onChange: () => void = () => {}
  /** Tells the other open tabs. */
  onSaved: (id: string) => void = () => {}
  onError: (e: unknown) => void = () => {}
  /** Thrown away: never downloaded again and, when only mine, removed from the far storage too. */
  trashed: ReadonlySet<string> = new Set()

  constructor(near: StorageProvider, clock: Clock) { this.near = near; this.clock = clock }

  async open(): Promise<void> {
    await this.near.signIn()
    await Promise.all((await this.near.list()).map(async (e) => {
      if (e.people) this.#people.set(e.id, e.people)
      const r = await this.near.read(e.id)
      if (r) this.#absorb(r.doc)
    }))
  }

  docs(): IterableIterator<Doc> { return this.#docs.values() }
  doc(id: string): Doc | undefined { return this.#docs.get(id) }
  people(id: string): readonly Person[] { return this.#people.get(id) ?? [] }
  object(doc: string, id: string): Obj | undefined { const d = this.#docs.get(doc); return d && read(d, id) }

  change(doc: string, id: string, fields: Record<string, Json>): void {
    let d = this.#docs.get(doc)
    if (!d) this.#docs.set(doc, (d = newDoc(doc)))
    write(d, this.clock, id, fields)
    this.#dirty.add(doc)
    clearTimeout(this.#timer)
    this.#timer = setTimeout(() => void this.flush(), 200)
    this.onChange()
  }

  remove(doc: string, id: string, yes = true): void { this.change(doc, id, { [DELETED]: yes }) }

  /** Writes everything pending right away: also called when the app goes to the background. */
  flush(): Promise<void> {
    clearTimeout(this.#timer)
    const ids = [...this.#dirty]
    this.#dirty.clear()
    this.#queue = this.#queue.then(async () => {
      for (const id of ids) try { await this.#align(this.near, id); this.onSaved(id) } catch (e) { this.#dirty.add(id); this.onError(e) }
      if (this.far?.signedIn()) for (const id of ids) try { await this.#align(this.far, id) } catch (e) { this.#known.delete(id); this.onError(e) }
    })
    return this.#queue
  }

  /** Another tab saved this document. */
  async reload(id: string): Promise<void> {
    const r = await this.near.read(id)
    if (r && this.#absorb(r.doc)) this.onChange()
  }

  connect(far: StorageProvider | null): void { this.far = far; this.#known.clear() }

  /** Brings news down and what is missing up. Cheap to call often: when nothing changed it costs one list. */
  sync(): Promise<void> {
    const far = this.far
    if (!far?.signedIn()) return Promise.resolve()
    this.#queue = this.#queue.then(async () => {
      const entries = new Map((await far.list()).map((e) => [e.id, e]))
      for (const e of entries.values()) if (e.people) this.#people.set(e.id, e.people)
      for (const id of new Set([...entries.keys(), ...this.#docs.keys()])) {
        const e = entries.get(id)
        if (this.trashed.has(id)) { if (e && (e.people?.length ?? 1) < 2) await far.remove(id); continue }
        if (e && this.#known.get(id) === e.version) continue
        if (await this.#align(far, id)) await this.near.write(this.#docs.get(id)!)
      }
      this.onChange()
    }).catch((e) => this.onError(e))
    return this.#queue
  }

  async putFile(doc: string, file: Blob): Promise<string> { const ref = newId(); await this.near.putFile(doc, ref, file); return ref }

  /** From here first, then from far away; what comes from far away stays here too. */
  async getFile(doc: string, ref: string): Promise<Blob | null> {
    const b = await this.near.getFile(doc, ref)
    if (b || !this.far?.signedIn()) return b
    const f = await this.far.getFile(doc, ref)
    if (f) await this.near.putFile(doc, ref, f)
    return f
  }

  /** Takes in a document that comes from outside, for example from a backup. */
  absorb(d: Doc): void { this.#absorb(d); this.#dirty.add(d.id); this.onChange() }

  /** Gone for good from this device. */
  async forget(id: string): Promise<void> { this.#docs.delete(id); this.#dirty.delete(id); await this.near.remove(id) }

  /** Reads, merges, writes back only when something is missing over there. Tells whether there was news. */
  async #align(s: StorageProvider, id: string): Promise<boolean> {
    const r = await s.read(id)
    const news = r ? this.#absorb(r.doc) : false
    const mine = this.#docs.get(id)
    if (!mine) return news
    let version = r?.version
    if (!r || merge(r.doc, mine)) version = await s.write(mine)
    if (s === this.far && version !== undefined) { await this.#sendFiles(s, mine); this.#known.set(id, version) }
    if (news) this.onChange()
    return news
  }

  /** If two people write at once and a file gets lost, whoever has it puts it back at the next round. */
  async #sendFiles(s: StorageProvider, d: Doc): Promise<void> {
    const refs = Object.values(d.objects).filter((f) => !f[DELETED]?.[0]).map((f) => f['ref']?.[0]).filter((r) => typeof r === 'string')
    if (!refs.length) return
    const there = new Set(await s.listFiles(d.id))
    for (const r of refs) if (!there.has(r)) { const b = await this.near.getFile(d.id, r); if (b) await s.putFile(d.id, r, b) }
  }

  #absorb(d: Doc): boolean {
    for (const fields of Object.values(d.objects)) for (const f of Object.values(fields)) this.clock.seen(f[1])
    const mine = this.#docs.get(d.id)
    if (mine) return merge(mine, d)
    this.#docs.set(d.id, structuredClone(d))
    return true
  }
}
