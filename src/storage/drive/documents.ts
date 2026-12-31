import type { Board } from '../../ports/live.ts'
import type { Entry, Person, Tie, Ties, Version } from '../../ports/storage.ts'
import { merge, validate, type Doc } from '../../core/document.ts'
import { words } from '../../core/words.ts'
import { DriveError, isGone } from './errors.ts'
import type { DriveFile, Http } from './http.ts'
import * as pack from './pack.ts'
import { SHARED_MOVES, alone, names, places } from './places.ts'

/** The map of a person: never shared, and never taken from somebody else's file. */
export const PERSONAL = 'map'
export const JSON_TYPE = 'application/json'
export const PACK_TYPE = 'application/x-spaces-pack'
export const FOLDER_TYPE = 'application/vnd.google-apps.folder'
/** Enough for the index of about a thousand images in one request. */
const FIRST_BYTES = 64 * 1024
/** Drive allows 30 labels, and four are already taken: two to recognise the file, one for its folder, one for its other half. */
const ROOM = 26

/** On a big file that went into the bin with its space, and not by hand in Drive's page: only that one may come out by itself. */
export const BINNED = 'binned'

/** `big`: a file by itself (large.ts). There may be many for a document. */
export type Kind = 'doc' | 'pack' | 'folder' | 'big'
export interface Label { readonly doc: string; readonly kind: Kind }
export interface Found { doc?: DriveFile; pack?: DriveFile; folder?: DriveFile; all: DriveFile[]; kinds: Map<string, Kind>; /** Two people say it is theirs, and nothing says which of them I know. */ twins?: boolean; /** Only for my map: others like it, made by an app of before that did not find this one. They are kept the same. */ more?: DriveFile[]; packs?: DriveFile[] }

export const oldest = (l: readonly DriveFile[]): DriveFile | undefined => l.reduce<DriveFile | undefined>((a, b) => (!a || b.createdTime < a.createdTime || (b.createdTime === a.createdTime && b.id < a.id) ? b : a), undefined)

export type Documents = ReturnType<typeof documents>

/** Which Drive files make up each document, and how to read and write them. */
export function documents(http: Http, { sharedMoves = SHARED_MOVES }: { sharedMoves?: boolean } = {}) {
  const known = new Map<string, Found>()
  const labels = new Map<string, Label | null>()
  const indexes = new Map<string, { rev: string; index: pack.Index }>()
  const queues = new Map<string, Promise<unknown>>()
  /** The last pack written, so that adding ten images does not download it ten times. */
  let last: { id: string; rev: string; content: Blob } | undefined
  /** This person, as `permissions` and `owners` call them. */
  let who = ''
  /** Until the app gives its own, what is learnt lasts as long as the page. */
  let ties: Ties = forNow(), tiesSeen = -1

  /** Changes to one document go one at a time, or two images added together would overwrite each other. */
  function inTurn<T>(id: string, f: () => Promise<T>): Promise<T> {
    const p = (queues.get(id) ?? Promise.resolve()).then(f)
    queues.set(id, p.catch(() => {}))
    return p
  }

  async function whoami(): ReturnType<Http['me']> {
    const me = await http.me()
    if (me.permissionId !== who) { who = me.permissionId; known.clear() }
    return me
  }
  const mine = async (): Promise<string> => (await whoami()).permissionId

  /** Who owns a file is for Google to say, and nobody can write it. */
  const owner = (f: DriveFile): string => (f.ownedByMe ? who : f.owners?.[0]?.permissionId ?? '?')
  /** The folders of the spaces: any of them may be shared. That of everything is not one of them. */
  let folders = new Set<string>(), homes = new Set<string>()
  /** A map can be in no folder that is made to be shared. Here unknown is not a no: not taking the map for the map would show an empty one, and make another. */
  const secret = (f: DriveFile): boolean => (!f.permissions || alone(f)) && !f.parents?.some((p) => folders.has(p))
  /** The person has shared by hand the folder with everything: the map in it is still the map, until `places.ts` takes it out of there. Only when there is no other. */
  const shown = (f: DriveFile): boolean => !!f.parents?.some((p) => homes.has(p))
  const where = places(http, { found: (id) => known.get(id), ids: () => known.keys(), put: (l, f) => put(l, f), drop: (id, file) => drop(id, file), turn: inTurn, mine: () => mine(), name: (id) => ties.name?.(id) }, sharedMoves)

  /**
   * Among the files that say they are a document, which ones it is. Dates, labels and contents can be written by others, so they never decide between people:
   * first what I have accepted from somebody, then what is mine, then what comes from one person only. The oldest wins only between files of the same person, made by two devices at once.
   */
  function choose(id: string, g: Found): void {
    const of = (kind: Kind) => g.all.filter((f) => g.kinds.get(f.id) === kind), mineOf = (kind: Kind) => { const l = of(kind).filter((f) => f.ownedByMe), safe = id === PERSONAL ? l.filter(secret) : l; return safe.length || id !== PERSONAL ? safe : l.filter(shown) }, own = (kind: Kind) => oldest(mineOf(kind))
    const others = (kind: Kind) => of(kind).filter((f) => !f.ownedByMe), tied = (f: DriveFile) => ties.get(f.id)?.doc === id
    g.twins = false; g.folder = own('folder')
    g.doc = oldest(others('doc').filter(tied)) ?? own('doc')
    // once it has been somebody's, nobody else can take their place, not even when theirs is gone
    if (!g.doc && !ties.of(id).some((t) => t.kind === 'doc' && t.by !== who)) {
      const free = others('doc'), from = new Set(free.map(owner))
      if (from.size > 1 || (from.has('?') && free.length > 1)) g.twins = true; else g.doc = oldest(free)
    }
    const d = g.doc
    g.pack = !d || d.ownedByMe ? own('pack') : oldest(others('pack').filter(tied)) ?? oldest(others('pack').filter((p) => owner(p) === owner(d)))
    // before it was in a folder, a second map was an accident of two devices, and the older one has all there is
    const later = (kind: Kind, f: DriveFile | undefined) => (id === PERSONAL && f?.parents?.some((p) => homes.has(p)) ? mineOf(kind).filter((x) => x.id !== f.id && x.createdTime > f.createdTime) : [])
    g.more = later('doc', g.doc); g.packs = later('pack', g.pack)
  }
  function put(label: Label, f: DriveFile): void {
    const g: Found = known.get(label.doc) ?? { all: [], kinds: new Map() }
    known.set(label.doc, g)
    g.all = [...g.all.filter((x) => x.id !== f.id), f]; g.kinds.set(f.id, label.kind)
    choose(label.doc, g)
  }
  /** It is not there any more. */
  function drop(id: string, file: string): void { const g = known.get(id); if (g) { g.all = g.all.filter((f) => f.id !== file); choose(id, g) } }
  /** What is known, unless something has been written down meanwhile, here or on another device. */
  const current = (id: string): Found | undefined => (tiesSeen === ties.rev() ? known.get(id) : undefined)
  function tie(f: DriveFile, doc: string, kind: Kind): void {
    const same = tiesSeen === ties.rev()
    ties.set(f.id, { doc, kind, by: owner(f) })
    if (same) tiesSeen = ties.rev()
  }
  /**
   * A second map, made by an app of before that did not see mine in its folder. It is read together with mine and never written: what is in it reaches mine with
   * the next change of whoever has read it, and until then it is still there. What was deleted stays deleted, because that remains written in mine (`compact`).
   * It comes down once for each version.
   */
  const seconds = new Map<string, { rev: string; doc: Doc }>()
  async function another(f: DriveFile): Promise<Doc | null> {
    const k = seconds.get(f.id)
    if (k?.rev === rev(f)) return structuredClone(k.doc)
    try { const d = await content(f); seconds.set(f.id, { rev: rev(f), doc: structuredClone(d) }); return d } catch (e) { if (isGone(e)) return null; throw e }
  }

  /** What a document is made of is written down: from here on its files cannot pass for anything else, whatever is written on them. */
  function keep(id: string): void {
    const g = current(id)
    if (g?.doc) for (const f of g.all) { const kind = g.kinds.get(f.id)!; if (kind !== 'big' && (f.ownedByMe || f === g.doc || f === g.pack)) tie(f, id, kind) }
  }

  async function labelOf(f: DriveFile): Promise<Label | null> {
    // what I have written down comes before what is written on the file
    const big = ties.big(`drive.${f.id}`), t = ties.get(f.id), p = f.appProperties
    if (t) return { doc: t.doc, kind: t.kind as Kind }
    if (big) return { doc: big, kind: 'big' }
    if (p?.['doc'] && (p['kind'] === 'doc' || p['kind'] === 'pack' || p['kind'] === 'folder' || p['kind'] === 'big')) return { doc: p['doc'], kind: p['kind'] }
    if (f.mimeType === FOLDER_TYPE) return null
    // also when it is not one of ours, or every look would download it again
    if (!labels.has(f.id)) labels.set(f.id, await lookInside(f))
    return labels.get(f.id)!
  }

  /** The id is written in the contents too: labels are private to the app and may not reach other people. */
  async function lookInside(f: DriveFile): Promise<Label | null> {
    try {
      const b = new Uint8Array(await (await http.download(f.id, 0, FIRST_BYTES - 1)).arrayBuffer())
      if (pack.isPack(b)) return { doc: (await readIndex(f)).doc, kind: 'pack' }
      return { doc: (await content(f)).id, kind: 'doc' }
    } catch (e) {
      if (isGone(e) || !(e instanceof DriveError) || e.reason === 'broken') return null
      throw e
    }
  }

  /** Returns the ids found now. */
  async function refresh(): Promise<Set<string>> {
    const now = ties.rev()
    if (now !== tiesSeen) known.clear()
    tiesSeen = now
    const files = await http.list()
    where.seen(files)
    homes = new Set(files.filter(where.isHome).map((f) => f.id))
    folders = new Set(files.filter((f) => f.mimeType === FOLDER_TYPE && !homes.has(f.id)).map((f) => f.id))
    const found = await Promise.all(files.map(async (f) => [await labelOf(f), f] as const))
    const good = found.filter((x): x is [Label, DriveFile] => { const [l, f] = x; return !!l && (!!f.ownedByMe || (l.doc !== PERSONAL && l.kind !== 'folder')) })
    const ids = new Set(good.map(([l]) => l.doc))
    for (const id of ids) known.delete(id)
    for (const [l, f] of good) put(l, f)
    return ids
  }

  const stat = async (f: DriveFile | undefined): Promise<DriveFile | undefined> => {
    if (!f) return undefined
    try { const now = await http.get(f.id); return now.trashed ? undefined : now } catch (e) { if (isGone(e)) return undefined; throw e }
  }

  /** The files as they are now. Asking by id is exact; the list may be a moment late. */
  async function lookup(id: string): Promise<Found | undefined> {
    await mine()
    const k = current(id)
    if (k?.doc) {
      const [doc, p] = await Promise.all([stat(k.doc), stat(k.pack)])
      if (doc && (p || !k.pack)) {
        put({ doc: id, kind: 'doc' }, doc)
        if (p) put({ doc: id, kind: 'pack' }, p)
        else await meet(id, doc)
        return k
      }
    }
    known.delete(id)
    await refresh()
    const g = known.get(id)
    if (g?.twins) throw new DriveError(words.twoCopies)
    return g
  }

  /** Files a document names that this person has not chosen, or that are not what it says: not asked about again. */
  const shut = new Set<string>()
  /** The pictures may have come after the document: its file says which one they are. Only what that file really is counts, because others can write there. */
  async function meet(id: string, doc: DriveFile): Promise<void> {
    const mate = doc.appProperties?.['mate']
    if (!mate || shut.has(mate) || !/^[\w-]{10,}$/.test(mate)) return
    const f = await stat({ ...doc, id: mate }), l = f && await labelOf(f)
    if (f && l?.doc === id && l.kind === 'pack' && owner(f) === owner(doc)) put(l, f); else shut.add(mate)
  }

  const content = async (f: DriveFile): Promise<Doc> => parse(await http.download(f.id))
  async function parse(b: Blob): Promise<Doc> {
    const text = await b.text()
    let x: unknown
    try { x = JSON.parse(text) } catch (e) { throw new DriveError(words.spaceFileDamaged, { reason: 'broken', cause: new Error((e as Error).name) }) }
    return validate(x)
  }

  async function readIndex(p: DriveFile): Promise<pack.Index> {
    const c = indexes.get(p.id)
    if (c && c.rev === rev(p)) return c.index
    let size = FIRST_BYTES
    for (;;) {
      const r = pack.readIndex(new Uint8Array(await (await http.download(p.id, 0, size - 1)).arrayBuffer()))
      if (typeof r !== 'number') { indexes.set(p.id, { rev: rev(p), index: r }); return r }
      if (r <= size) throw new DriveError(words.picturesDamaged, { reason: 'broken' })
      size = r
    }
  }

  const namesOf = (id: string, name = ties.name?.(id)) => names(id, id === PERSONAL ? words.mapFile : name)
  const called = (d: Doc): string | undefined => { const n = d.objects[d.id]?.['name']?.[0]; return typeof n === 'string' ? n : undefined }

  /** Made when there is something to put in it, or when others come in: they could not make it themselves. Next to the document, so it is open to the same people. */
  async function ensurePack(id: string, g: Found | undefined, name?: string): Promise<DriveFile> {
    if (g?.pack) return g.pack
    if (g?.doc && !g.doc.ownedByMe) throw new DriveError(words.picturesMissing)
    const at = g?.doc?.parents ?? [(id === PERSONAL ? await where.open() : await where.folder(id, name)).id]
    const p = await http.create({ name: namesOf(id, name).pack, mimeType: PACK_TYPE, parents: at, appProperties: { doc: id, kind: 'pack', ...(g?.doc && { mate: g.doc.id }) } }, pack.build(id, [], []))
    put({ doc: id, kind: 'pack' }, p)
    // the others find it from here, without looking at the whole list
    if (g?.doc) put({ doc: id, kind: 'doc' }, await http.change(g.doc.id, { appProperties: { mate: p.id } }))
    return p
  }

  /**
   * What whoever is let in needs to find written on the two files of a shared space: the folder, to put a big file in it, and on each which one is the other,
   * so that choosing one is enough to know both. `null` when it is there already.
   */
  function hints(f: DriveFile, g: Found): Record<string, string> | null {
    const doc = f.id === g.doc?.id, mate = doc ? g.pack : g.doc, all: Record<string, string> = { ...(doc && g.folder && { folder: g.folder.id }), ...(mate && { mate: mate.id }) }
    return Object.entries(all).every(([k, v]) => f.appProperties?.[k] === v) ? null : all
  }

  const pictureIn = async (p: DriveFile, ref: string): Promise<Blob | null> => { const at = pack.place(await readIndex(p), ref); return at ? pack.open(await http.download(p.id, at.from, at.to), ref, at) : null }

  async function add(id: string, p: DriveFile, ref: string, file: Blob): Promise<void> {
    const old = last?.id === p.id && last.rev === rev(p) ? last.content : await http.download(p.id)
    const index = pack.readIndex(new Uint8Array(await old.slice(0, await indexSize(old)).arrayBuffer())) as pack.Index
    if (index.items.some((i) => i[0] === ref)) return
    const next = pack.add(old, index, ref, file), now = await http.replace(p.id, next)
    put({ doc: id, kind: 'pack' }, now)
    last = { id: p.id, rev: rev(now), content: next }
  }

  /** The pictures of this space are in a file this person has not chosen. Only for those of others: mine I always see. */
  const hidden = (id: string): boolean => { const g = known.get(id); return !!g?.doc && !g.doc.ownedByMe && !g.pack }

  const fileOf = async (id: string): Promise<string> => { await mine(); const f = current(id)?.doc ?? (await lookup(id))?.doc; if (!f) throw new DriveError(words.notOnDriveYet); return f.id }

  return {
    fileOf, mine, lookup, stat, put, content, readIndex, keep, hints, ensurePack, hidden, turn: inTurn, folder: where.folder, rename: where.rename, names: namesOf,
    /** What a file says it is, and if it says nothing, what is inside. `null`: it is not one of ours. */
    what: labelOf,
    ties: { use(t: Ties): void { ties = t; tiesSeen = -1 }, keep(): void { for (const id of known.keys()) keep(id); void where.tidy() } },
    /** For whoever has to wait for it: the tests. */
    tidy: where.tidy,
    /**
     * The files of an invite, for a document that may be here already. The same ones as before are always welcome. Others only when the ones
     * I had are gone and these are of the same person, or whoever makes a file with the name of one of my spaces would get what I write in it.
     */
    async admit(id: string, d: DriveFile, p: DriveFile | undefined, coming?: (mine: boolean) => Promise<void>): Promise<void> {
      if (coming) {
        await mine(); await refresh()
        const g = known.get(id)
        // what it does may bring my map, and with it what the files are: they are looked at again below
        const own = !!g?.all.some((f) => f.ownedByMe && g.kinds.get(f.id) === 'doc')
        if (own || g?.doc?.id !== d.id) await coming(own)
      }
      const no = () => new DriveError(words.otherCopy, { final: true })
      await mine(); await refresh()
      const g = known.get(id), td = ties.get(d.id), tp = p && ties.get(p.id), link = ties.link(id)
      if ((td && td.doc !== id) || (tp && tp.doc !== id)) throw no()
      const from = ties.of(id).filter((t) => t.kind === 'doc' && t.by !== who), others = g?.all.filter((f) => f.id !== d.id && g.kinds.get(f.id) === 'doc') ?? []
      if (!td) {
        if (link && !link.startsWith(`drive.${d.id}.`)) throw no()
        if (from.length) { if (others.some((f) => !f.ownedByMe && ties.get(f.id)) || !from.some((t) => t.by !== '?' && t.by === owner(d))) throw no() }
        // the link I look at it with has already said which one it is
        else if (!link && !d.ownedByMe && others.length) {
          // it was here before the app wrote these things down
          const old = others.filter((f) => !f.ownedByMe), x = old[0], xp = x && g!.all.find((f) => g!.kinds.get(f.id) === 'pack' && f.id !== p?.id && owner(f) === owner(x))
          if (old.length === 1) { tie(x!, id, 'doc'); if (xp) tie(xp, id, 'pack') }
          throw no()
        }
      }
      if (p && !tp && owner(p) !== owner(d)) throw no()
      for (const [f, kind] of [[d, 'doc'], [p, 'pack']] as const) if (f) { labels.set(f.id, { doc: id, kind }); tie(f, id, kind); put({ doc: id, kind }, f) }
    },
    /** These have just been chosen as the pictures of a document of somebody else. False when they are not: of another space, or not of who made it. */
    async pictures(id: string, f: DriveFile): Promise<boolean> {
      const d = current(id)?.doc ?? (await lookup(id))?.doc, l = await labelOf(f)
      if (!d || l?.doc !== id || l.kind !== 'pack' || owner(f) !== owner(d) || (await readIndex(f)).doc !== id) return false
      tie(f, id, 'pack'); shut.delete(f.id); put({ doc: id, kind: 'pack' }, f)
      return true
    },
    drop,
    /** A big file may have come from another document. */
    remember(f: DriveFile, l: Label): void { if (l.kind === 'big') for (const g of known.values()) g.all = g.all.filter((x) => x.id !== f.id); labels.set(f.id, l); put(l, f) },
    /** What is known of it, without asking. */
    seen: (id: string): Found | undefined => known.get(id),

    /** Google gives the address when there is no name. */
    async account() { const { displayName, emailAddress: email } = await whoami(), name = displayName?.trim(); return { ...(name && !name.includes('@') && { name }), ...(email && { email }) } },

    /** Only what is mine: the others' files take their own room. */
    async sizes(): Promise<ReadonlyMap<string, number>> {
      await whoami()
      if (!known.size) await refresh()
      return new Map([...known].flatMap(([id, g]) => { const own = g.all.filter((f) => f.ownedByMe); return own.length ? [[id, own.reduce((sum, f) => sum + Number(f.size ?? 0), 0)] as const] : [] }))
    },
    async used(): Promise<number> { return [...(await this.sizes()).values()].reduce((sum, n) => sum + n, 0) },

    async list(): Promise<Entry[]> {
      await mine()
      return [...await refresh()].flatMap((id) => { const g = known.get(id); return g?.twins ? [{ id, version: '', unsure: true }] : g?.doc ? [{ id, version: version(g), ...(id !== PERSONAL && !ties.get(g.doc.id) && { unsure: true }), ...people(g.doc, who), ...(g.doc.permissions && { open: g.doc.permissions.some((p) => p.type === 'anyone') }) }] : [] })
    },

    async version(id: string): Promise<Version | null> { const g = await lookup(id); return g?.doc ? version(g) : null },

    async read(id: string): Promise<{ doc: Doc; version: Version; theirs?: boolean; own?: () => Promise<Doc> } | null> {
      // what is inside is asked for together with which version it is, so that one does not wait for the other: that they are the same is said by the sum
      const file = current(id)?.doc?.id, inside = file ? http.download(file).catch(() => null) : null
      const g = await lookup(id)
      if (!g?.doc) return null
      // taken before the content: if somebody writes in between, the next look finds a newer version
      const v = version(g), b = await inside, own = oldest(g.all.filter((f) => f.ownedByMe && g.kinds.get(f.id) === 'doc'))
      const others = await Promise.all((g.more ?? []).map(another))
      const doc = b && g.doc.id === file && await isIt(b, g.doc.sha256Checksum) ? await parse(b) : await content(g.doc)
      if (doc.id !== id) throw new DriveError(words.wrongSpace)
      for (const o of others) if (o?.id === id) merge(doc, o)
      return { doc, version: v, ...(!g.doc.ownedByMe && { theirs: true, ...(own && { own: () => content(own) }) }) }
    },

    write: (doc: Doc): Promise<Version> => inTurn(doc.id, async () => {
      await mine()
      const k = current(doc.id), g = k?.doc ? k : await lookup(doc.id)
      const body = new Blob([JSON.stringify(doc)], { type: JSON_TYPE })
      if (g?.doc) {
        try {
          put({ doc: doc.id, kind: 'doc' }, await http.replace(g.doc.id, body))
          // guests need them, and do not see them by themselves. Once: for spaces shared before there were any
          if (g.folder && g.doc.ownedByMe) for (const kind of ['doc', 'pack'] as const) { const f = g[kind], missing = f?.ownedByMe && hints(f, g); if (missing) put({ doc: doc.id, kind }, await http.change(f.id, { appProperties: missing })) }
        } catch (e) { if (isGone(e)) known.delete(doc.id); throw e }
        return version(g)
      }
      const name = called(doc), at = doc.id === PERSONAL ? await where.open() : await where.folder(doc.id, name), mate = known.get(doc.id)?.pack
      put({ doc: doc.id, kind: 'doc' }, await http.create({ name: namesOf(doc.id, name).doc, mimeType: JSON_TYPE, parents: [at.id], appProperties: { doc: doc.id, kind: 'doc', ...(doc.id !== PERSONAL && { folder: at.id }), ...(mate && { mate: mate.id }) } }, body))
      return version(known.get(doc.id)!)
    }),

    remove: (id: string): Promise<void> => inTurn(id, async () => {
      await mine()
      await refresh()
      const g = known.get(id)
      if (!g?.doc?.ownedByMe) return
      // every copy, or an older double would bring the document back
      for (const f of g.all) if (f.ownedByMe && f.id !== g.folder?.id) try { await http.change(f.id, { trashed: true, ...(f.appProperties?.['kind'] === 'big' && { appProperties: { [BINNED]: '1' } }) }) } catch (e) { if (!isGone(e)) throw e }
      // its folder too, when nobody else has ever been let in: it is empty
      if (g.folder && alone(g.folder) && g.folder.appProperties?.['home'] && !g.folder.description) await http.change(g.folder.id, { trashed: true }).catch((e) => { if (!isGone(e)) throw e })
      known.delete(id)
    }),

    putFile: (id: string, ref: string, file: Blob): Promise<void> => inTurn(id, async () => {
      await add(id, await ensurePack(id, await lookup(id)), ref, file)
    }),

    async getFile(id: string, ref: string): Promise<Blob | null> {
      if (hidden(id)) return null
      // first with what is already known, then once more from scratch: somebody may have rewritten the pack
      for (const g of [current(id), undefined]) {
        const p = (g ?? await lookup(id))?.pack
        if (!p) { if (g) continue; return null }
        const at = pack.place(await readIndex(p), ref)
        if (!at) continue
        try {
          const b = await pack.open(await http.download(p.id, at.from, at.to), ref, at)
          if (b) return b
        } catch (e) { if (!(e instanceof DriveError && e.status === 416)) throw e }
      }
      // the pictures of a second map stay where that app has put them
      for (const p of current(id)?.packs ?? []) { const b = await pictureIn(p, ref); if (b) return b }
      // one of mine that is no longer used (`read`): its pictures are still wanted, to put it aside
      const g = current(id)
      if (g?.pack && !g.pack.ownedByMe) for (const p of g.all) if (p.ownedByMe && g.kinds.get(p.id) === 'pack') { const b = await pictureIn(p, ref); if (b) return b }
      return null
    },

    /** The labels of the file with the data: changing them does not touch its contents, nor its version. */
    board(id: string): Board {
      const file = () => fileOf(id)
      return {
        room: ROOM,
        read: async () => (await http.get(await file())).appProperties ?? {},
        write: async (changes) => { await http.change(await file(), { appProperties: changes }) },
      }
    },

    async listFiles(id: string): Promise<string[]> {
      const g = await lookup(id)
      return g?.pack ? (await readIndex(g.pack)).items.map((i) => i[0]) : []
    },
  }
}

function forNow(): Ties {
  const all = new Map<string, Tie>()
  return { rev: () => all.size, get: (f) => all.get(f), of: (d) => [...all.values()].filter((t) => t.doc === d), set(f, t) { if (!all.has(f)) all.set(f, t) }, big: () => undefined, link: () => undefined }
}

const rev = (f: DriveFile): string => f.headRevisionId ?? f.modifiedTime ?? ''

/** The pack counts too: when an image is overwritten by somebody else, its author has to notice and send it again. */
const version = (g: Found): Version => [`${g.doc ? rev(g.doc) : ''}/${g.pack ? rev(g.pack) : ''}`, ...[...g.more ?? [], ...g.packs ?? []].map(rev)].join('+')

/** These bytes are that version. When it cannot be told they are not. */
async function isIt(b: Blob, sum: string | undefined): Promise<boolean> {
  if (!sum || !(crypto as Crypto | undefined)?.subtle) return false
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].map((x) => x.toString(16).padStart(2, '0')).join('') === sum.toLowerCase()
}

async function indexSize(b: Blob): Promise<number> {
  const r = pack.readIndex(new Uint8Array(await b.slice(0, 8).arrayBuffer()))
  return typeof r === 'number' ? r : r.start
}

/** Names only. For accounts without a name Google shows the e-mail address, which must not travel. */
function people(f: DriveFile, me: string): { people?: Person[] } {
  const p = f.permissions?.filter((x) => (x.type === 'user' || x.type === 'group') && !x.deleted)
  return p?.length ? { people: p.map((x) => ({ id: x.id, name: x.displayName && !x.displayName.includes('@') ? x.displayName : words.nameless, ...(x.id === me && { me: true }) })) } : {}
}
