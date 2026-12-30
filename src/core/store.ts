import type { Pace, Person, StorageProvider, Version } from '../ports/storage.ts'
import { without } from './mixed.ts'
import { words } from './words.ts'
import { DELETED, compact, merge, newDoc, newId, read, write, type Clock, type Doc, type Json, type Obj } from './document.ts'

/** For how long what somebody has told me is theirs to save. Afterwards whoever has it does it. */
const THEIRS = 60_000
/** A field of an object, in one word. Somebody else chooses the names, and may put anything in them. */
const keyOf = (object: string, field: string): string => JSON.stringify([object, field])
const NOTE = 'spaces.known.'
export const STAMP = /^[0-9a-z]{9}-[0-9a-z]{4,}-/

/** For how long the files of a document are believed to be there, while nobody else has written in it. */
const LOOKED = 60_000
/** For a storage that does not say how often it likes to be asked: nothing that could be too much for anybody. */
const CALM: Pace = { rest: 3_000, longest: 15_000, look: 15_000, all: 60_000 }

export interface SyncState { readonly busy: boolean; readonly at: number | null; readonly error: unknown }

/** `change` something is done here, `leave` it is its turn, `write` it goes, `sent` it is there and the others are told; `heard` somebody else has told me, `shown` I see it. */
export type Step = 'change' | 'leave' | 'write' | 'sent' | 'heard' | 'shown'
const refsOf = (d: Doc, ...fields: readonly string[]): string[] => Object.values(d.objects).filter((f) => !f[DELETED]?.[0]).flatMap((f) => fields.map((k) => f[k]?.[0])).filter((r) => typeof r === 'string')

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
  /** My map: before the others also when aligning, because it says what the others are. */
  #first: string | undefined
  #dirty = new Set<string>()
  #known = new Map<string, Version>()
  #timer: ReturnType<typeof setTimeout> | undefined
  /** Saved here, still to be sent. */
  #unsent = new Set<string>()
  #leaving: ReturnType<typeof setTimeout> | undefined
  /** When the first of them started waiting. */
  #since: number | null = null
  /** What was the same on both sides, in this visit: as long as the far version is still that one, there is nothing to download. */
  #base = new Map<string, { readonly version: Version; readonly rev: number }>()
  /** When each was last looked at, and when all of them were. */
  #looked = new Map<string, number>()
  #round = -Infinity
  #refusals = 0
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
  /** It has just arrived on the far storage, pictures too: whoever is in it can fetch it. */
  onSent: (id: string) => void = () => {}
  /** The document where somebody else is now, and hears at once of what I save. */
  together: string | null = null
  /** Something is being written right now, letter by letter: it is sent when one stops. Everything else is complete as soon as it is done. */
  typing: () => boolean = () => false
  /** How far what is done here, or by the others, has got: only to see where the time goes. */
  onStep: (step: Step, id: string) => void = () => {}
  /** When it was last certain that nobody else had written there. */
  #sure = new Map<string, number>()
  /** Whether somebody else has written, asked while waiting to send. */
  #asking = new Map<string, Promise<void>>()
  /** What has just been written here, field by field: for who tells the others at once. */
  onWrote: (id: string, object: string, fields: readonly string[]) => void = () => {}
  /** What others have told me and I have not seen on the storage yet, by field: whoever has written it is saving it, and doing it as well would only get in their way. */
  #told = new Map<string, Map<string, { readonly stamp: string; readonly at: number }>>()
  /** Like `#revs`, without what others have told me. */
  #own = new Map<string, number>()
  #taken = new Set<string>()
  #taking = 0 as unknown as ReturnType<typeof setTimeout>
  /** The pictures and files that are certainly over there. */
  #there = new Map<string, { readonly files: Set<string>; readonly at: number }>()
  onError: (e: unknown) => void = () => {}
  /** Thrown away: never downloaded again and, when only mine, removed from the far storage too. */
  trashed: ReadonlySet<string> = new Set()
  /** Where to remember, between visits, what is already aligned with the far storage. Without it everything is checked again. */
  notes: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = null

  /** This big file is with this document because I put it there. A card that names it is not enough: it may come from anybody in the space. */
  belongs: (doc: string, way: string) => boolean = () => false

  /** Only looked at, through somebody's link: never changed here, never sent to my far storage. Its files come from `outside`. */
  sealed: (id: string) => boolean = () => false
  /**
   * When I came into somebody's document of which I already had a copy of my own (`Sharing.coming`). What I had written before then, and they do not have, stays out of theirs:
   * from every device and every tab, also those that still have the old copy in memory.
   */
  since: (id: string) => string | undefined = () => undefined
  /** To be done before that, once: mine is put aside. `there` is theirs. Afterwards `since` answers. */
  apart: (id: string, there: Doc) => Promise<void> = async () => {}
  outside: (id: string, ref: string) => Promise<Blob | null> = async () => null
  onSealed: () => void = () => {}
  /** This device has been emptied, from here or from another tab: what is in memory must not go back on it. */
  over: () => boolean = () => false
  #closed = false
  get #shut(): boolean { return this.#closed || this.over() }
  /** What went wrong the last time with each document. */
  #why = new Map<string, unknown>()

  /** Mine, and open to whoever has the link. */
  #open = new Set<string>()
  isOpen(id: string): boolean { return this.#open.has(id) }
  setOpen(id: string, yes: boolean): void { if (yes) this.#open.add(id); else this.#open.delete(id) }

  /** How it is going with the far storage: when everything was last the same on both sides, and what went wrong since. */
  #sync: SyncState = { busy: false, at: null, error: null }
  #jobs = 0
  onSync: () => void = () => {}
  /** Something of mine has still to leave. */
  get pending(): boolean { return this.#dirty.size > 0 || this.#unsent.size > 0 }
  /** Something is only in memory: the device has not taken it. */
  get unsaved(): boolean { return this.#dirty.size > 0 }
  /** This document is the same here and there, as far as we know. */
  aligned(id: string): boolean { return !!this.far && !this.#dirty.has(id) && this.#same(id) !== undefined }
  get syncState(): SyncState { return this.#sync }
  /** `all`: the job has looked at every document, so if it went well earlier errors are over. */
  async #job(all: boolean, work: () => Promise<unknown>): Promise<void> {
    this.#jobs++; this.#sync = { ...this.#sync, busy: true }; this.onSync()
    let error: unknown = null
    try { error = await work() ?? null } catch (e) { error = e; this.onError(e) }
    this.#jobs--
    if (error !== null) this.#refusals++; else if (all) this.#refusals = 0
    const still = error ?? (all ? null : this.#sync.error)
    this.#sync = { busy: this.#jobs > 0, at: still === null ? Date.now() : this.#sync.at, error: still }; this.onSync()
  }

  constructor(near: StorageProvider, clock: Clock) { this.near = near; this.clock = clock }

  /** Learns which documents there are, and reads only `first`. */
  async open(first?: string): Promise<void> {
    this.#first = first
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
    if (this.#closed) return
    if (this.sealed(doc)) return this.onSealed()
    let d = this.#docs.get(doc)
    if (!d) this.#docs.set(doc, (d = newDoc(doc)))
    write(d, this.clock, id, fields)
    this.#touch(doc)
    this.onWrote(doc, id, Object.keys(fields))
    this.#dirty.add(doc)
    this.#fetch(doc)
    clearTimeout(this.#timer)
    const quick = this.together === doc && !!this.#quick
    if (quick) this.onStep('change', doc)
    if (quick && !this.typing()) this.#hurry = true
    // who writes without ever stopping is seen all the same, when somebody is there to see it
    this.#begun ??= this.clock.now()
    this.#timer = setTimeout(() => void this.save(), this.#hurry ? 0 : quick ? Math.max(0, Math.min(200, this.#begun + 500 - this.clock.now())) : 200)
    this.onChange()
  }

  /** Its pictures can be seen from now on: those that were waiting here leave. */
  opened(id: string): void { this.#there.delete(id); this.recheck(id); void this.save() }

  /** To be aligned with the far storage at the next save, even if nothing in it has changed. */
  recheck(id: string): void { this.#know(id, null); if (this.far && !this.sealed(id)) this.#unsent.add(id) }

  remove(doc: string, id: string, yes = true): void { this.change(doc, id, { [DELETED]: yes }) }

  /** What has just been done is complete, like a move in a game, and somebody is there to see it: it leaves at once. */
  #hurry = false
  /** The first change that is not on the device yet. */
  #begun: number | null = null
  /** On the device, now. The far storage gets it a little later, all together. */
  save(): Promise<void> {
    clearTimeout(this.#timer); this.#begun = null
    if (this.#shut) return this.#saving
    const ids = [...this.#dirty]
    this.#dirty.clear()
    // forgotten before saving: if the page closes halfway, next time these are checked again
    for (const id of ids) { this.#know(id, null); if (this.far && !this.sealed(id)) this.#unsent.add(id) }
    this.#saving = this.#saving.catch(() => {}).then(async () => {
      for (const id of ids) try { await this.#align(this.near, id); this.#away.delete(id); this.onSaved(id) } catch (e) { this.#dirty.add(id); this.onError(e) }
    })
    if (this.#unsent.size && this.far) {
      const pace = this.far.pace ?? CALM, now = this.clock.now(), here = this.together !== null && this.#unsent.has(this.together) ? this.#quick : undefined, { rest, longest } = here ?? pace
      this.#since ??= now
      if (here && !this.#hurry) this.#ask(this.together!)
      clearTimeout(this.#leaving)
      this.#leaving = setTimeout(() => void this.#send(), here && this.#hurry ? 0 : Math.max(0, Math.min(rest, this.#since + longest - now)))
    }
    this.#hurry = false
    return this.#saving
  }

  #send(): Promise<void> {
    clearTimeout(this.#leaving); this.#since = null
    const saved = this.#saving
    this.#queue = this.#queue.catch(() => {}).then(async () => {
      await saved
      const far = this.far, ids = [...this.#unsent]
      if (ids.length && far?.signedIn()) await this.#job(false, async () => {
        let problem: unknown
        const send = async (id: string): Promise<void> => { try { await this.#align(far, id) } catch (e) { this.#know(id, null); this.#why.set(id, e); this.onError(e); problem = e } }
        // somebody is waiting for this one: it goes first, and again before each of the others if there is more in it
        const here = this.together, first = here !== null && ids.includes(here), again = async (): Promise<void> => { if (here !== null && !problem && here === this.together && this.#unsent.has(here)) await send(here) }
        if (first) await send(here!)
        for (const id of ids) if (id !== here) { await again(); await send(id) }
        return problem
      })
    })
    return this.#queue
  }

  /** The pace for when somebody else is here. Not while the storage refuses: then everybody slows down. */
  get #quick(): Pace['together'] { return this.#refusals ? undefined : this.far?.pace?.together }
  /** Nobody else had written a moment ago. Asking takes about as long as this is believed, and somebody could write in that time as well: then they find out at the next look, and put back what is missing. */
  #fresh(id: string): boolean { return this.together === id && this.clock.now() - (this.#sure.get(id) ?? -Infinity) < (this.#quick?.fresh ?? 0) }
  /** While one is still writing: so the answer is there when it is time to send. */
  #ask(id: string): void {
    const far = this.far, base = this.#base.get(id)
    if (!far?.version || !base || this.since(id) !== undefined || !this.#quick?.fresh || this.#asking.has(id) || this.#fresh(id)) return
    const heard = this.#heard
    this.#asking.set(id, far.version(id).then((v) => { if (v === base.version && base === this.#base.get(id) && heard === this.#heard) this.#sure.set(id, this.clock.now()) }, () => { /* it will be asked again */ }).finally(() => this.#asking.delete(id)))
  }

  /** One has stopped writing in this document: if somebody is there to see it, the last letters do not wait to see whether there are more. */
  done(id: string): void { if (this.together === id && this.#quick && (this.#dirty.has(id) || (this.#unsent.has(id) && this.#since !== null))) void this.flush() }

  /** Writes everything pending right away, here and far: also called when the app goes to the background. */
  flush(): Promise<void> { void this.#keep(); void this.save(); return this.#send() }

  /** Another tab saved this document. */
  async reload(id: string): Promise<void> {
    if (this.#shut) return
    const r = await this.near.read(id)
    if (!r) return
    // the other tab may not be connected: whoever is has to send this
    const news = this.#absorb(r.doc)
    if (this.#away.delete(id) || news) { this.#know(id, null); this.onChange() }
  }

  connect(far: StorageProvider | null): void { this.far = far; this.#known.clear(); this.#base.clear(); this.#sure.clear(); this.#there.clear(); this.#told.clear(); this.#unsent.clear(); this.#looked.clear(); this.#round = -Infinity; this.#refusals = 0; this.#sync = { ...this.#sync, at: null, error: null } }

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
    // what was still on its way when this device was emptied says nothing of what is here now
    if (this.#shut) return
    try { if (v === null) this.notes?.removeItem(NOTE + id); else this.notes?.setItem(NOTE + id, `${this.far!.id}:${v}`) } catch { /* it will be checked again */ }
  }

  /**
   * To be called every few seconds, with the document one is in, or `null` when all of them are in sight.
   * It asks only when it is time, at the pace of the storage: that document often, the others now and then.
   * When the storage refuses it asks less and less, or everybody together would keep it on its knees.
   */
  pulse(id: string | null): Promise<void> {
    const far = this.far
    if (!far?.signedIn() || this.#jobs) return Promise.resolve()
    const { look, all } = far.pace ?? CALM, now = this.clock.now(), refused = this.#refusals > 0
    const wait = refused ? Math.min(look * 2 ** this.#refusals, Math.max(look, all)) : look
    if (now - Math.max(this.#round, (id !== null && !refused && this.#looked.get(id)) || -Infinity) < wait) return Promise.resolve()
    return id === null || refused || !far.version || now - this.#round >= all ? this.sync() : this.#look(id)
  }

  #hearing = false
  #heard = 0
  /** Somebody who is in this document says that they have saved it. Many words in a row are one look; while the storage asks to slow down, it waits for the usual one. */
  heard(id: string): Promise<void> {
    this.#heard++; this.#sure.delete(id); this.onStep('heard', id)
    if (!this.#quick || !this.far?.version || !this.far.signedIn() || this.#hearing) return this.#queue
    this.#hearing = true
    return this.#look(id, true)
  }

  /** Somebody is here again: what they did while nobody could tell me is looked for now, not at the next round. */
  meanwhile(id: string): Promise<void> { return this.far?.signedIn() && this.#quick && !this.#hearing ? this.#look(id) : this.#queue }

  /** News of one document. When it is no longer over there, the next full round will know what to do. */
  #look(id: string, told = false): Promise<void> {
    this.#looked.set(id, this.clock.now())
    this.#queue = this.#queue.catch(() => {}).then(async () => {
      if (told) this.#hearing = false
      const far = this.far
      if (!far?.version || !far.signedIn() || this.sealed(id) || this.trashed.has(id)) return
      try {
        if (told) { await this.#align(far, id, true); return this.onStep('shown', id) }
        const v = await far.version(id)
        if (v !== null && v !== (this.#unsent.has(id) ? this.#base.get(id)?.version : this.#same(id))) { this.#sure.delete(id); await this.#align(far, id) }
      } catch (e) { this.#refusals++; this.#sync = { ...this.#sync, error: e }; this.onError(e); this.onSync() }
    })
    return this.#queue
  }

  /** Brings news down and what is missing up, for every document. When nothing changed it costs one list. */
  sync(): Promise<void> {
    const far = this.far
    if (!far?.signedIn()) return Promise.resolve()
    this.#round = this.clock.now()
    this.#queue = this.#queue.catch(() => {}).then(() => this.#job(true, async () => {
      const entries = new Map((await far.list()).map((e) => [e.id, e]))
      for (const e of entries.values()) { if (e.people) this.#people.set(e.id, e.people); if (e.open !== undefined) this.setOpen(e.id, e.open) }
      let failed = 0, problem: unknown, lost = false
      const all = new Set([...entries.keys(), ...this.ids()]), first = this.#first
      for (const id of first !== undefined && all.has(first) ? new Set([first, ...all]) : all) try {
        const e = entries.get(id)
        if (this.sealed(id) || (lost && e?.unsure)) continue
        if (this.trashed.has(id)) { if (e && (e.people?.length ?? 1) < 2) await far.remove(id); continue }
        if (e && this.has(id) && this.#same(id) === e.version) continue
        // somebody has written there: that nobody had a moment ago is not true any more
        if (e && this.#base.get(id)?.version !== e.version) this.#sure.delete(id)
        await this.#align(far, id)
        failed = 0
      } catch (e) {
        this.#know(id, null); this.#why.set(id, e); this.onError(e); problem = e; lost ||= id === first
        // one is that document's problem, three in a row are the network's
        if (++failed > 2 || !far.signedIn()) break
      }
      if (!lost && failed < 3) far.ties?.keep()
      this.onChange()
      return problem
    }))
    return this.#queue
  }

  async putFile(doc: string, file: Blob): Promise<string> { const ref = newId(); if (!this.#shut) await this.near.putFile(doc, ref, file); return ref }

  /** From here first, then from far away. What comes from far away stays here too, unless it is only to be looked at once: pictures are needed to draw the map, files are not. */
  async getFile(doc: string, ref: string, keep = true): Promise<Blob | null> {
    const b = await this.near.getFile(doc, ref)
    if (b) return b
    const f = this.sealed(doc) ? await this.outside(doc, ref) : this.far?.signedIn() ? await this.far.getFile(doc, ref) : null
    if (f && keep && !this.#shut) await this.near.putFile(doc, ref, f)
    return f
  }

  /** The newest copy of something only looked at. */
  async receive(d: Doc): Promise<void> { await this.load(d.id); if (!this.#shut && this.#absorb(d)) { await this.near.write(this.#docs.get(d.id)!); this.onSaved(d.id); this.onChange() } }
  /** All its pictures and files are over there: whoever hears of it now can also see it. */
  whole(doc: string, id: string): boolean {
    const f = this.#docs.get(doc)?.objects[id], there = this.#there.get(doc)?.files
    return !!f && refsOf({ ...newDoc(doc), objects: { [id]: f } }, 'ref', 'cover', 'big').every((r) => there?.has(r))
  }
  /** What somebody in this document has just done, told by them while they save it. It counts as what comes from the storage, and it is seen at once. */
  take(d: Doc): void {
    if (this.#shut || this.together !== d.id || this.sealed(d.id) || !this.#docs.has(d.id)) return
    const was = this.#docs.get(d.id)!, told = this.#told.get(d.id) ?? new Map<string, { readonly stamp: string; readonly at: number }>(), at = this.clock.now()
    for (const [id, fields] of Object.entries(d.objects)) for (const [k, f] of Object.entries(fields)) if (f[1] > (was.objects[id]?.[k]?.[1] ?? '')) told.set(keyOf(id, k), { stamp: f[1], at })
    if (!this.#absorb(d, false)) return
    this.#told.set(d.id, told); this.#know(d.id, null); this.onChange()
    // on the device a little later, many at once: whoever has done it has it already
    this.#taken.add(d.id); clearTimeout(this.#taking); this.#taking = setTimeout(() => void this.#keep(), 1_000)
  }
  #keep(): Promise<void> {
    clearTimeout(this.#taking); const ids = [...this.#taken]; this.#taken.clear()
    if (ids.length && !this.#shut) this.#saving = this.#saving.catch(() => {}).then(async () => { for (const id of ids) try { await this.#align(this.near, id) } catch (e) { this.onError(e) } })
    return this.#saving
  }
  /** Something of mine, or that has waited too long for who had to save it, is not `there`. */
  #owes(mine: Doc, there: Doc): boolean {
    const told = this.#told.get(mine.id), now = this.clock.now()
    return Object.entries(mine.objects).some(([id, fields]) => Object.entries(fields).some(([k, f]) => {
      if ((there.objects[id]?.[k]?.[1] ?? '') >= f[1]) return false
      const t = told?.get(keyOf(id, k)); return t?.stamp !== f[1] || now - t.at >= THEIRS
    }))
  }
  /** What is `there` need not be waited for any more; without it, everything. */
  #arrived(id: string, there?: Doc): void {
    const told = this.#told.get(id); if (!told) return
    for (const [key, t] of told) { const [o, k] = JSON.parse(key) as [string, string]; if (!there || (there.objects[o]?.[k]?.[1] ?? '') >= t.stamp) told.delete(key) }
    if (!told.size) this.#told.delete(id)
  }

  /** Takes in a document that comes from outside, for example from a backup. */
  absorb(d: Doc): void { this.#absorb(d); this.#dirty.add(d.id); this.#fetch(d.id); this.onChange() }
  #fetch(id: string): void { if (this.#away.has(id)) this.load(id).catch((e) => this.onError(e)) }

  /** Gone for good from this device. */
  async forget(id: string): Promise<void> { this.#docs.delete(id); this.#away.delete(id); this.#dirty.delete(id); this.#unsent.delete(id); this.#base.delete(id); this.#told.delete(id); this.#taken.delete(id); this.#know(id, null); await this.near.remove(id) }

  /**
   * The documents that are not certainly over there, with their files, and why where it is known. It asks now: what was known from before is not enough
   * to throw away the copy that is here. Those only looked at are not among them: they were never ours to send. It fails when nobody can tell.
   */
  async onlyHere(): Promise<ReadonlyMap<string, unknown>> {
    const far = this.far, left = new Map<string, unknown>()
    if (!far?.signedIn()) throw new Error('', { cause: 'nobody to ask' })
    // nobody is waited for: what the others have told me and is not there yet, I save
    for (const id of this.#told.keys()) { this.#base.delete(id); this.#know(id, null) }
    this.#told.clear()
    // a round may leave something to write, for example which file is which: then it takes another one
    for (let i = 0; i < 3 && (i === 0 || this.pending); i++) { await this.flush(); await this.sync() }
    for (const id of this.ids()) {
      if (this.sealed(id) || this.trashed.has(id)) continue
      if (!this.aligned(id)) { left.set(id, this.#why.get(id) ?? this.#sync.error); continue }
      // that the document is there says nothing about its pictures: somebody may have lost one while writing at the same time
      try { if ((await this.near.listFiles(id)).length) { const d = await this.load(id); if (d && !await this.#sendFiles(far, d)) left.set(id, new Error(words.picturesMissing)) } } catch (e) { left.set(id, e) }
    }
    if (!far.signedIn() || far !== this.far) throw this.#sync.error ?? new Error('', { cause: 'nobody to ask' })
    // the round did not end well: then what seems the same is only what was the same before
    if (!left.size && this.#sync.error !== null) throw this.#sync.error
    return left
  }
  /**
   * The same without asking anybody, for when there is nobody to ask: those with no note of having been equal on both sides. A note is written only when a document
   * and its files have arrived, and goes before any change is saved, also from another tab. `where` is the storage they have to be on.
   */
  async unsent(where?: string): Promise<readonly string[]> {
    if (!this.#shut) await this.save()
    const here = new Set(this.near.ids ? await this.near.ids() : (await this.near.list()).map((e) => e.id))
    // not on the device yet, or never
    for (const id of [...this.#dirty, ...this.#docs.keys()]) here.add(id)
    return [...here].filter((id) => {
      if (this.sealed(id) || this.trashed.has(id)) return false
      if (this.#dirty.has(id)) return true
      try { return !this.notes?.getItem(NOTE + id)?.startsWith(where === undefined ? '' : `${where}:`) } catch { return true }
    })
  }
  /** Some document has been on a far storage. */
  sent(): boolean { try { return [...this.ids()].some((id) => this.notes?.getItem(NOTE + id)) } catch { return false } }
  /** From here on nothing changes and nothing is written on this device. */
  close(): void { this.#closed = true }
  reopen(): void { this.#closed = false }
  /**
   * Everything goes from this device, all at once or not at all, and `label` is written in its place. Only once closed. The far storage is not even told.
   * What is on its way there is not waited for: it writes nothing here any more, and the network may take as long as it wants.
   */
  async empty(label: string): Promise<void> {
    if (!this.#closed || !this.near.empty) throw new Error('not closed')
    await this.#saving.catch(() => {})
    await this.near.empty(label)
    this.connect(null)
  }

  /**
   * Reads, merges, writes back only when something is missing over there. Tells whether there was news.
   * `changed`: it is known that somebody has written there, so there is no need to ask before reading.
   */
  async #align(s: StorageProvider, id: string, changed = false): Promise<boolean> {
    const far = s === this.far, heard = this.#heard
    if (far) await this.load(id)
    if (far && !changed) { this.onStep('leave', id); await this.#asking.get(id) }
    // nobody has written there since the last time: what is there is already here, and does not have to come down again
    // in somebody's document entered over a copy of my own it always comes down: `since`
    let since = far ? this.since(id) : undefined
    const base = far && since === undefined ? this.#base.get(id) : undefined, still = !changed && base && s.version && (this.#fresh(id) || await s.version(id) === base.version) ? base : undefined
    const r = still ? null : await s.read(id)
    // the one I had may have more than there is here
    if (far && r?.theirs && r.own && since === undefined) { this.#absorb(await r.own()); await this.apart(id, r.doc); since = this.since(id) }
    const old = this.#docs.get(id), less = !!(r?.theirs && since !== undefined && old && without(old, r.doc, since))
    if (less) this.#touch(id)
    const news = (r ? this.#absorb(r.doc) : false) || less
    const mine = this.#docs.get(id)
    if (!mine) return news
    // here first: if sending fails, what has just arrived is already safe
    if (far && news && !this.#shut) await this.near.write(mine)
    // seen at once: what has still to leave may take a while
    if (news) this.onChange()
    if (far && r) this.#arrived(id, r.doc)
    const rev = this.rev(id), own = this.#own.get(id), told = far ? this.#told.get(id) : undefined
    let version = still?.version ?? r?.version
    const late = !!told && [...told.values()].some((t) => this.clock.now() - t.at >= THEIRS)
    // what I have only been told may not be there even if nobody has written since: who had to save it may have gone away
    const sent = still ? late || (still.rev !== rev && (!told || this.#unsent.has(id))) : !r || (told ? this.#owes(mine, r.doc) : merge(r.doc, mine))
    if (sent && far) this.onStep('write', id)
    const all = told && new Map([...told].map(([k, t]) => [k, t.stamp]))
    if (sent) version = await s.write(mine)
    // it was in what I have written; what has been told meanwhile was not
    if (sent && all) { for (const [k, stamp] of all) if (told!.get(k)?.stamp === stamp) told!.delete(k); if (!told!.size) this.#told.delete(id) }
    if (far) {
      const tell = (): void => { if (sent && s === this.far && !this.#shut) { this.onStep('sent', id); this.onSent(id) } }
      // nothing else has to arrive for it to be seen whole: the others are told before looking at the files again
      const files = refsOf(mine, 'ref', 'cover', 'big'), known = this.#there.get(id), early = files.every((r) => known?.files.has(r))
      if (early) tell()
      // nobody has touched them since they were seen there: what is done next does not wait for looking again
      const looked = !!still && early && this.together === id && this.clock.now() - (known?.at ?? -Infinity) < LOOKED
      const all = looked || await this.#sendFiles(s, mine)
      const big = Object.values(mine.objects).filter((f) => !f[DELETED]?.[0]).map((f) => f['big']?.[0]).filter((w) => typeof w === 'string' && this.belongs(id, w)) as string[]
      if (big.length && !looked) await s.large?.hold(id, big)
      // changed meanwhile, or not connected any more: the next round will say
      if (version !== undefined && s === this.far) {
        // what is there is what was here at `rev`: true also when something has changed since, and then only that has to leave, without reading everything again
        this.#base.set(id, { version, rev })
        if (heard === this.#heard) this.#sure.set(id, this.clock.now())
      }
      if (version !== undefined && own === this.#own.get(id) && s === this.far) {
        this.#unsent.delete(id)
        // what is written has arrived, some pictures have not: it is not the same on both sides, and whoever empties this device has to know
        if (!all) { this.#know(id, null); this.#why.set(id, new Error(words.picturesMissing)) }
        else { if (rev === this.rev(id) && !this.#told.has(id)) this.#know(id, version); this.#why.delete(id) }
        this.onSync()
      }
      if (s === this.far && !looked && all) this.#there.set(id, { files: new Set(files), at: this.clock.now() })
      if (!early) tell()
    }
    return news
  }

  /**
   * If two people write at once and a file gets lost, whoever has it puts it back at the next round.
   * False when some are only on this device, because the person has not asked for the pictures of this document yet: those over there are not seen, so nothing is said to be missing and nothing is put there.
   */
  async #sendFiles(s: StorageProvider, d: Doc): Promise<boolean> {
    const refs = refsOf(d, 'ref', 'cover')
    if (!refs.length) return true
    if (s.photos?.hidden(d.id)) { const here = new Set(await this.near.listFiles(d.id)); return !refs.some((r) => here.has(r)) }
    const there = new Set(await s.listFiles(d.id))
    for (const r of refs) if (!there.has(r)) { const b = await this.near.getFile(d.id, r); if (b) await s.putFile(d.id, r, b) }
    return true
  }

  #absorb(d: Doc, own = true): boolean {
    // alphabetical order is time order: the last one is enough
    let last = ''
    for (const id in d.objects) for (const k in d.objects[id]) { const t = d.objects[id]![k]![1]; if (t > last && STAMP.test(t)) last = t }
    if (last) this.clock.seen(last)
    const mine = this.#docs.get(d.id), now = this.clock.now()
    compact(d, now)
    if (mine && !merge(mine, d)) return false
    if (mine) compact(mine, now)
    if (!mine) this.#docs.set(d.id, d)
    this.#touch(d.id, own)
    return true
  }
  #touch(id: string, own = true): void { this.#revs.set(id, this.rev(id) + 1); if (own) this.#own.set(id, (this.#own.get(id) ?? 0) + 1) }
}
