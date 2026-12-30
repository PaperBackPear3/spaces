import type { Board } from '../../ports/live.ts'
import type { Entry, Person, Tie, Ties, Version } from '../../ports/storage.ts'
import { validate, type Doc } from '../../core/document.ts'
import { words } from '../../core/words.ts'
import { DriveError, isGone } from './errors.ts'
import type { DriveFile, Http } from './http.ts'
import * as pack from './pack.ts'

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
interface Label { readonly doc: string; readonly kind: Kind }
export interface Found { doc?: DriveFile; pack?: DriveFile; folder?: DriveFile; all: DriveFile[]; kinds: Map<string, Kind>; /** Two people say it is theirs, and nothing says which of them I know. */ twins?: boolean }

export type Documents = ReturnType<typeof documents>

/** Which Drive files make up each document, and how to read and write them. */
export function documents(http: Http) {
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
  const oldest = (l: readonly DriveFile[]): DriveFile | undefined => l.reduce<DriveFile | undefined>((a, b) => (!a || b.createdTime < a.createdTime || (b.createdTime === a.createdTime && b.id < a.id) ? b : a), undefined)
  /** The folders this app has made, all of them to share something. */
  let folders = new Set<string>()
  const alone = (f: DriveFile): boolean => (f.permissions?.filter((p) => !p.deleted).length ?? 1) < 2 && !f.parents?.some((p) => folders.has(p))

  /**
   * Among the files that say they are a document, which ones it is. Dates, labels and contents can be written by others, so they never decide between people:
   * first what I have accepted from somebody, then what is mine, then what comes from one person only. The oldest wins only between files of the same person, made by two devices at once.
   */
  function choose(id: string, g: Found): void {
    const of = (kind: Kind) => g.all.filter((f) => g.kinds.get(f.id) === kind), own = (kind: Kind) => oldest(of(kind).filter((f) => f.ownedByMe && (id !== PERSONAL || alone(f))))
    const others = (kind: Kind) => of(kind).filter((f) => !f.ownedByMe), tied = (f: DriveFile) => ties.get(f.id)?.doc === id
    g.twins = false; g.folder = own('folder')
    g.doc = oldest(others('doc').filter(tied)) ?? own('doc')
    // once it has been somebody's, nobody else can take their place, not even when theirs is gone
    if (!g.doc && !ties.of(id).some((t) => t.kind === 'doc' && t.by !== who)) {
      const free = others('doc').filter((f) => others('pack').some((p) => owner(p) === owner(f))), from = new Set(free.map(owner))
      if (from.size > 1 || (from.has('?') && free.length > 1)) g.twins = true; else g.doc = oldest(free)
    }
    const d = g.doc
    g.pack = !d || d.ownedByMe ? own('pack') : oldest(others('pack').filter(tied)) ?? oldest(others('pack').filter((p) => owner(p) === owner(d)))
  }
  function put(label: Label, f: DriveFile): void {
    const g: Found = known.get(label.doc) ?? { all: [], kinds: new Map() }
    known.set(label.doc, g)
    g.all = [...g.all.filter((x) => x.id !== f.id), f]; g.kinds.set(f.id, label.kind)
    choose(label.doc, g)
  }
  /** What is known, unless something has been written down meanwhile, here or on another device. */
  const current = (id: string): Found | undefined => (tiesSeen === ties.rev() ? known.get(id) : undefined)
  function tie(f: DriveFile, doc: string, kind: Kind): void {
    const same = tiesSeen === ties.rev()
    ties.set(f.id, { doc, kind, by: owner(f) })
    if (same) tiesSeen = ties.rev()
  }
  /** What a document is made of is written down: from here on its files cannot pass for anything else, whatever is written on them. */
  function keep(id: string): void {
    const g = current(id)
    if (g?.doc && g.pack) for (const f of g.all) { const kind = g.kinds.get(f.id)!; if (kind !== 'big' && (f.ownedByMe || f === g.doc || f === g.pack)) tie(f, id, kind) }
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
    folders = new Set(files.filter((f) => f.mimeType === FOLDER_TYPE).map((f) => f.id))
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
    if (k?.doc && k.pack) {
      const [doc, p] = await Promise.all([stat(k.doc), stat(k.pack)])
      if (doc && p) { put({ doc: id, kind: 'doc' }, doc); put({ doc: id, kind: 'pack' }, p); return k }
    }
    known.delete(id)
    await refresh()
    const g = known.get(id)
    if (g?.twins) throw new DriveError(words.twoCopies)
    return g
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

  /** For the person looking at their Drive. The app finds its files by their labels, so a name in another language changes nothing. */
  const nameOf = (id: string) => id === PERSONAL ? words.mapFile : words.spaceFile(id)
  const createPack = (id: string) => http.create(
    { name: `${words.mapPictures(nameOf(id))}.pack`, mimeType: PACK_TYPE, appProperties: { doc: id, kind: 'pack' } },
    pack.build(id, [], []))

  /** The pack comes first: a document that can be seen always has both files. */
  async function ensurePack(id: string, g: Found | undefined): Promise<DriveFile> {
    if (g?.pack) return g.pack
    if (g?.doc && !g.doc.ownedByMe) throw new DriveError(words.picturesMissing)
    const p = await createPack(id)
    put({ doc: id, kind: 'pack' }, p)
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

  const fileOf = async (id: string): Promise<string> => { await mine(); const f = current(id)?.doc ?? (await lookup(id))?.doc; if (!f) throw new DriveError(words.notOnDriveYet); return f.id }

  return {
    fileOf, mine, lookup, stat, put, content, readIndex, keep, hints,
    /** What a file says it is, and if it says nothing, what is inside. `null`: it is not one of ours. */
    what: labelOf,
    ties: { use(t: Ties): void { ties = t; tiesSeen = -1 }, keep(): void { for (const id of known.keys()) keep(id) } },
    /**
     * The files of an invite, for a document that may be here already. The same ones as before are always welcome. Others only when the ones
     * I had are gone and these are of the same person, or whoever makes a file with the name of one of my spaces would get what I write in it.
     */
    async admit(id: string, d: DriveFile, p: DriveFile, coming?: (mine: boolean) => Promise<void>): Promise<void> {
      if (coming) {
        await mine(); await refresh()
        const g = known.get(id)
        // what it does may bring my map, and with it what the files are: they are looked at again below
        const own = !!g?.all.some((f) => f.ownedByMe && g.kinds.get(f.id) === 'doc')
        if (own || g?.doc?.id !== d.id) await coming(own)
      }
      const no = () => new DriveError(words.otherCopy, { final: true })
      await mine(); await refresh()
      const g = known.get(id), td = ties.get(d.id), tp = ties.get(p.id), link = ties.link(id)
      if ((td && td.doc !== id) || (tp && tp.doc !== id)) throw no()
      const from = ties.of(id).filter((t) => t.kind === 'doc' && t.by !== who), others = g?.all.filter((f) => f.id !== d.id && g.kinds.get(f.id) === 'doc') ?? []
      if (!td) {
        if (link && !link.startsWith(`drive.${d.id}.`)) throw no()
        if (from.length) { if (others.some((f) => !f.ownedByMe && ties.get(f.id)) || !from.some((t) => t.by !== '?' && t.by === owner(d))) throw no() }
        // the link I look at it with has already said which one it is
        else if (!link && !d.ownedByMe && others.length) {
          // it was here before the app wrote these things down
          const old = others.filter((f) => !f.ownedByMe), x = old[0], xp = x && g!.all.find((f) => g!.kinds.get(f.id) === 'pack' && f.id !== p.id && owner(f) === owner(x))
          if (old.length === 1 && xp) { tie(x!, id, 'doc'); tie(xp, id, 'pack') }
          if (xp || others.some((f) => f.ownedByMe)) throw no()
        }
      }
      if (!tp && owner(p) !== owner(d)) throw no()
      labels.set(d.id, { doc: id, kind: 'doc' }); labels.set(p.id, { doc: id, kind: 'pack' })
      tie(d, id, 'doc'); tie(p, id, 'pack')
      put({ doc: id, kind: 'doc' }, d); put({ doc: id, kind: 'pack' }, p)
    },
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
      const doc = b && g.doc.id === file && await isIt(b, g.doc.sha256Checksum) ? await parse(b) : await content(g.doc)
      if (doc.id !== id) throw new DriveError(words.wrongSpace)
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
      await ensurePack(doc.id, g)
      put({ doc: doc.id, kind: 'doc' }, await http.create({ name: `${nameOf(doc.id)}.json`, mimeType: JSON_TYPE, appProperties: { doc: doc.id, kind: 'doc' } }, body))
      return version(known.get(doc.id)!)
    }),

    remove: (id: string): Promise<void> => inTurn(id, async () => {
      await mine()
      await refresh()
      const g = known.get(id)
      if (!g?.doc?.ownedByMe) return
      // every copy, or an older double would bring the document back
      for (const f of g.all) if (f.ownedByMe && f.id !== g.folder?.id) try { await http.change(f.id, { trashed: true, ...(f.appProperties?.['kind'] === 'big' && { appProperties: { [BINNED]: '1' } }) }) } catch (e) { if (!isGone(e)) throw e }
      known.delete(id)
    }),

    putFile: (id: string, ref: string, file: Blob): Promise<void> => inTurn(id, async () => {
      const p = await ensurePack(id, await lookup(id))
      const old = last?.id === p.id && last.rev === rev(p) ? last.content : await http.download(p.id)
      const index = pack.readIndex(new Uint8Array(await old.slice(0, await indexSize(old)).arrayBuffer())) as pack.Index
      if (index.items.some((i) => i[0] === ref)) return
      const next = pack.add(old, index, ref, file)
      const now = await http.replace(p.id, next)
      put({ doc: id, kind: 'pack' }, now)
      last = { id: p.id, rev: rev(now), content: next }
    }),

    async getFile(id: string, ref: string): Promise<Blob | null> {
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
      // one of mine that is no longer used (`read`): its pictures are still wanted, to put it aside
      const g = current(id)
      if (g?.pack && !g.pack.ownedByMe) for (const p of g.all) if (p.ownedByMe && g.kinds.get(p.id) === 'pack') { const at = pack.place(await readIndex(p), ref), b = at && await pack.open(await http.download(p.id, at.from, at.to), ref, at); if (b) return b }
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
      const p = (await lookup(id))?.pack
      return p ? (await readIndex(p)).items.map((i) => i[0]) : []
    },
  }
}

function forNow(): Ties {
  const all = new Map<string, Tie>()
  return { rev: () => all.size, get: (f) => all.get(f), of: (d) => [...all.values()].filter((t) => t.doc === d), set(f, t) { if (!all.has(f)) all.set(f, t) }, big: () => undefined, link: () => undefined }
}

const rev = (f: DriveFile): string => f.headRevisionId ?? f.modifiedTime ?? ''

/** The pack counts too: when an image is overwritten by somebody else, its author has to notice and send it again. */
const version = (g: Found): Version => `${g.doc ? rev(g.doc) : ''}/${g.pack ? rev(g.pack) : ''}`

/** These bytes are that version. When it cannot be told they are not. */
async function isIt(b: Blob, sum: string | undefined): Promise<boolean> {
  if (!sum || !globalThis.crypto?.subtle) return false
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
