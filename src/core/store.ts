import type { Person, StorageProvider, Version } from '../ports/storage.ts'
import { DELETED, merge, newDoc, newId, read, write, type Clock, type Doc, type Json, type Obj } from './document.ts'

const NOTE = 'spaces.known.', STAMP = /^[0-9a-z]{9}-[0-9a-z]{4,}-/

export interface SyncState { readonly busy: boolean; readonly at: number | null; readonly error: unknown }

/**
 * Keeps documents in memory, saves them on the device at once and, when there is one, aligns them with a far storage.
 * The app never waits for the network: it reads and writes here, the rest happens later.
 * Documents are read one by one, when somebody needs them, and one that cannot be read stops nothing but itself.
 */
export class Store {
  #docs = new Map<string, Doc>()
  /** On this device, but not read yet. What is changed meanwhile is merged when it arrives. */
  #away = new Set<string>()
  #loading = new Map<string, Promise<Doc | undefined>>()
  #revs = new Map<string, number>()
  #people = new Map<string, readonly Person[]>()
  #dirty = new Set<string>()
  #known = new Map<string, Version>()
  #timer: ReturnType<typeof setTimeout> | undefined
  /** Two queues, so that a slow network never delays saving on the device. */
  #saving: Promise<void> = Promise.resolve()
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
  /** Where to remember, between visits, what is already aligned with the far storage. Without it everything is checked again. */
  notes: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = null

  /** Only looked at, through somebody's link: never changed here, never sent to my far storage. Its files come from `outside`. */
  sealed: (id: string) => boolean = () => false
  outside: (id: string, ref: string) => Promise<Blob | null> = async () => null
  onSealed: () => void = () => {}
  /** Mine, and open to whoever has the link. */
  #open = new Set<string>()
  isOpen(id: string): boolean { return this.#open.has(id) }
  setOpen(id: string, yes: boolean): void { if (yes) this.#open.add(id); else this.#open.delete(id) }

  /** How it is going with the far storage: when everything was last the same on both sides, and what went wrong since. */
  #sync: SyncState = { busy: false, at: null, error: null }
  #jobs = 0
  onSync: () => void = () => {}
  /** Something of mine has still to leave. */
  get pending(): boolean { return this.#dirty.size > 0 || this.#sending > 0 }
  #sending = 0
  /** This document is the same here and there, as far as we know. */
  aligned(id: string): boolean { return !!this.far && !this.#dirty.has(id) && this.#same(id) !== undefined }
  get syncState(): SyncState { return this.#sync }
  /** `all`: the job has looked at every document, so if it went well earlier errors are over. */
  async #job(all: boolean, work: () => Promise<unknown>): Promise<void> {
    this.#jobs++; this.#sync = { ...this.#sync, busy: true }; this.onSync()
    let error: unknown = null
    try { error = await work() ?? null } catch (e) { error = e; this.onError(e) }
    this.#jobs--
    const still = error ?? (all ? null : this.#sync.error)
    this.#sync = { busy: this.#jobs > 0, at: still === null ? Date.now() : this.#sync.at, error: still }; this.onSync()
  }

  constructor(near: StorageProvider, clock: Clock) { this.near = near; this.clock = clock }

  /** Learns which documents there are, and reads only `first`. */
  async open(first?: string): Promise<void> {
    await this.near.signIn()
    if (this.near.ids) for (const id of await this.near.ids()) this.#away.add(id)
    else for (const e of await this.near.list()) { this.#away.add(e.id); if (e.people) this.#people.set(e.id, e.people) }
    if (first !== undefined) await this.load(first)
  }

  /** Reads a document from the device, once. Fails when it is there but cannot be read. */
  load(id: string): Promise<Doc | undefined> {
    if (!this.#away.has(id)) return Promise.resolve(this.#docs.get(id))
    let p = this.#loading.get(id)
    if (!p) {
      p = this.near.read(id).then((r) => {
        if (r) this.#absorb(r.doc)
        this.#away.delete(id)
        this.onChange()
        return this.#docs.get(id)
      }).finally(() => this.#loading.delete(id))
      this.#loading.set(id, p)
    }
    return p
  }
  /** Everything that can be read, for whoever needs it all: a backup. What cannot be read is reported and skipped. */
  async loadAll(): Promise<Doc[]> {
    await Promise.all([...this.#away].map((id) => this.load(id).catch((e) => this.onError(e))))
    return [...this.#docs].filter(([id]) => !this.#away.has(id)).map(([, d]) => d)
  }

  ids(): Set<string> { return new Set([...this.#docs.keys(), ...this.#away]) }
  has(id: string): boolean { return this.#docs.has(id) || this.#away.has(id) }
  loaded(id: string): boolean { return this.#docs.has(id) && !this.#away.has(id) }
  /** Grows every time the document changes, so that what was worked out from it can be kept. */
  rev(id: string): number { return this.#revs.get(id) ?? 0 }
  doc(id: string): Doc | undefined { return this.#docs.get(id) }
  people(id: string): readonly Person[] { return this.#people.get(id) ?? [] }
  object(doc: string, id: string): Obj | undefined { const d = this.#docs.get(doc); return d && read(d, id) }

  change(doc: string, id: string, fields: Record<string, Json>): void {
    if (this.sealed(doc)) return this.onSealed()
    let d = this.#docs.get(doc)
    if (!d) this.#docs.set(doc, (d = newDoc(doc)))
    write(d, this.clock, id, fields)
    this.#touch(doc)
    this.#dirty.add(doc)
    this.#fetch(doc)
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
    // forgotten before saving: if the page closes halfway, next time these are checked again
    for (const id of ids) this.#know(id, null)
    const saved = (this.#saving = this.#saving.catch(() => {}).then(async () => {
      for (const id of ids) try { await this.#align(this.near, id); this.#away.delete(id); this.onSaved(id) } catch (e) { this.#dirty.add(id); this.onError(e) }
    }))
    this.#queue = this.#queue.catch(() => {}).then(async () => {
      await saved
      const far = this.far
      if (ids.length && far?.signedIn()) await this.#job(false, async () => {
        let problem: unknown
        this.#sending++
        for (const id of ids) if (!this.sealed(id)) try { await this.#align(far, id) } catch (e) { this.#know(id, null); this.onError(e); problem = e }
        this.#sending--
        return problem
      })
    })
    return this.#queue
  }

  /** Another tab saved this document. */
  async reload(id: string): Promise<void> {
    const r = await this.near.read(id)
    if (!r) return
    // the other tab may not be connected: whoever is has to send this
    const news = this.#absorb(r.doc)
    if (this.#away.delete(id) || news) { this.#know(id, null); this.onChange() }
  }

  connect(far: StorageProvider | null): void { this.far = far; this.#known.clear(); this.#sync = { ...this.#sync, at: null, error: null } }

  /** The version of the far storage that holds the same things as this device. */
  #same(id: string): Version | undefined {
    if (!this.#known.has(id) && this.far) try {
      const v = this.notes?.getItem(NOTE + id), who = `${this.far.id}:`
      if (v?.startsWith(who)) this.#known.set(id, v.slice(who.length))
    } catch { /* it will be checked again */ }
    return this.#known.get(id)
  }
  #know(id: string, v: Version | null): void {
    if (v === null) this.#known.delete(id); else this.#known.set(id, v)
    try { if (v === null) this.notes?.removeItem(NOTE + id); else this.notes?.setItem(NOTE + id, `${this.far!.id}:${v}`) } catch { /* it will be checked again */ }
  }

  /** Brings news down and what is missing up. Cheap to call often: when nothing changed it costs one list. */
  sync(): Promise<void> {
    const far = this.far
    if (!far?.signedIn()) return Promise.resolve()
    this.#queue = this.#queue.catch(() => {}).then(() => this.#job(true, async () => {
      const entries = new Map((await far.list()).map((e) => [e.id, e]))
      for (const e of entries.values()) { if (e.people) this.#people.set(e.id, e.people); if (e.open !== undefined) this.setOpen(e.id, e.open) }
      let failed = 0, problem: unknown
      for (const id of new Set([...entries.keys(), ...this.ids()])) try {
        const e = entries.get(id)
        if (this.sealed(id)) continue
        if (this.trashed.has(id)) { if (e && (e.people?.length ?? 1) < 2) await far.remove(id); continue }
        if (e && this.has(id) && this.#same(id) === e.version) continue
        await this.#align(far, id)
        failed = 0
      } catch (e) {
        this.#know(id, null); this.onError(e); problem = e
        // one is that document's problem, three in a row are the network's
        if (++failed > 2 || !far.signedIn()) break
      }
      this.onChange()
      return problem
    }))
    return this.#queue
  }

  async putFile(doc: string, file: Blob): Promise<string> { const ref = newId(); await this.near.putFile(doc, ref, file); return ref }

  /** From here first, then from far away; what comes from far away stays here too. */
  async getFile(doc: string, ref: string): Promise<Blob | null> {
    const b = await this.near.getFile(doc, ref)
    if (b) return b
    const f = this.sealed(doc) ? await this.outside(doc, ref) : this.far?.signedIn() ? await this.far.getFile(doc, ref) : null
    if (f) await this.near.putFile(doc, ref, f)
    return f
  }

  /** The newest copy of something only looked at. */
  async receive(d: Doc): Promise<void> { await this.load(d.id); if (this.#absorb(d)) { await this.near.write(this.#docs.get(d.id)!); this.onSaved(d.id); this.onChange() } }
  /** Takes in a document that comes from outside, for example from a backup. */
  absorb(d: Doc): void { this.#absorb(d); this.#dirty.add(d.id); this.#fetch(d.id); this.onChange() }
  #fetch(id: string): void { if (this.#away.has(id)) this.load(id).catch((e) => this.onError(e)) }

  /** Gone for good from this device. */
  async forget(id: string): Promise<void> { this.#docs.delete(id); this.#away.delete(id); this.#dirty.delete(id); this.#know(id, null); await this.near.remove(id) }

  /** Reads, merges, writes back only when something is missing over there. Tells whether there was news. */
  async #align(s: StorageProvider, id: string): Promise<boolean> {
    const far = s === this.far
    if (far) await this.load(id)
    const r = await s.read(id)
    const news = r ? this.#absorb(r.doc) : false
    const mine = this.#docs.get(id)
    if (!mine) return news
    // here first: if sending fails, what has just arrived is already safe
    if (far && news) await this.near.write(mine)
    const rev = this.rev(id)
    let version = r?.version
    if (!r || merge(r.doc, mine)) version = await s.write(mine)
    if (far) {
      await this.#sendFiles(s, mine)
      // changed meanwhile, or not connected any more: the next round will say
      if (version !== undefined && rev === this.rev(id) && s === this.far) { this.#know(id, version); this.onSync() }
    }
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
    // alphabetical order is time order: the last one is enough
    let last = ''
    for (const id in d.objects) for (const k in d.objects[id]) { const t = d.objects[id]![k]![1]; if (t > last && STAMP.test(t)) last = t }
    if (last) this.clock.seen(last)
    const mine = this.#docs.get(d.id)
    if (mine && !merge(mine, d)) return false
    if (!mine) this.#docs.set(d.id, d)
    this.#touch(d.id)
    return true
  }
  #touch(id: string): void { this.#revs.set(id, this.rev(id) + 1) }
}
