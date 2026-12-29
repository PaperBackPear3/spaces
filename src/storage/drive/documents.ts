import type { Board } from '../../ports/live.ts'
import type { Entry, Person, Version } from '../../ports/storage.ts'
import { validate, type Doc } from '../../core/document.ts'
import { words } from '../../core/words.ts'
import { DriveError, isGone } from './errors.ts'
import type { DriveFile, Http } from './http.ts'
import type { Session } from './session.ts'
import * as pack from './pack.ts'

/** The map of a person: never shared, and never taken from somebody else's file. */
export const PERSONAL = 'map'
const JSON_TYPE = 'application/json'
export const FOLDER_TYPE = 'application/vnd.google-apps.folder'
/** Enough for the index of about a thousand images in one request. */
const FIRST_BYTES = 64 * 1024
/** Drive allows 30 labels, and three are already taken: two to recognise the file, one for its folder. */
const ROOM = 27

/** On a big file that went into the bin with its space, and not by hand in Drive's page: only that one may come out by itself. */
export const BINNED = 'binned'

/** `big`: a file by itself (large.ts). There may be many for a document. */
export type Kind = 'doc' | 'pack' | 'folder' | 'big'
interface Label { readonly doc: string; readonly kind: Kind }
export interface Found { doc?: DriveFile; pack?: DriveFile; folder?: DriveFile; all: DriveFile[] }

export type Documents = ReturnType<typeof documents>

/** Which Drive files make up each document, and how to read and write them. */
export function documents(http: Http, session: Session) {
  const known = new Map<string, Found>()
  const labels = new Map<string, Label | null>()
  const indexes = new Map<string, { rev: string; index: pack.Index }>()
  const queues = new Map<string, Promise<unknown>>()
  /** The last pack written, so that adding ten images does not download it ten times. */
  let last: { id: string; rev: string; content: Blob } | undefined
  let me: ReturnType<Http['me']> | undefined
  let account = 0

  /** Changes to one document go one at a time, or two images added together would overwrite each other. */
  function inTurn<T>(id: string, f: () => Promise<T>): Promise<T> {
    const p = (queues.get(id) ?? Promise.resolve()).then(f)
    queues.set(id, p.catch(() => {}))
    return p
  }

  function whoami(): ReturnType<Http['me']> {
    if (account !== session.count()) { account = session.count(); known.clear(); me = undefined }
    return me ??= http.me().catch((e) => { me = undefined; throw e })
  }
  const mine = async (): Promise<string> => (await whoami()).permissionId

  function put(label: Label, f: DriveFile): void {
    const g = known.get(label.doc) ?? { all: [] }
    known.set(label.doc, g)
    g.all = [...g.all.filter((x) => x.id !== f.id), f]
    if (label.kind === 'big') return
    const other = g[label.kind]
    // two devices may create the same document at once: everybody has to choose the same copy
    if (!other || other.id === f.id || f.createdTime < other.createdTime || (f.createdTime === other.createdTime && f.id < other.id)) g[label.kind] = f
  }

  async function labelOf(f: DriveFile): Promise<Label | null> {
    const p = f.appProperties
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
    const files = await http.list()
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
    const k = known.get(id)
    if (k?.doc && k.pack) {
      const [doc, p] = await Promise.all([stat(k.doc), stat(k.pack)])
      if (doc && p) { k.doc = doc; k.pack = p; return k }
    }
    known.delete(id)
    await refresh()
    return known.get(id)
  }

  async function content(f: DriveFile): Promise<Doc> {
    const text = await (await http.download(f.id)).text()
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
    { name: `${words.mapPictures(nameOf(id))}.pack`, mimeType: 'application/x-spaces-pack', appProperties: { doc: id, kind: 'pack' } },
    pack.build(id, [], []))

  /** The pack comes first: a document that can be seen always has both files. */
  async function ensurePack(id: string, g: Found | undefined): Promise<DriveFile> {
    if (g?.pack) return g.pack
    if (g?.doc && !g.doc.ownedByMe) throw new DriveError(words.picturesMissing)
    const p = await createPack(id)
    put({ doc: id, kind: 'pack' }, p)
    return p
  }

  return {
    mine, lookup, stat, put, content, readIndex,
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
      const who = await mine()
      return [...await refresh()].flatMap((id) => { const g = known.get(id); return g?.doc ? [{ id, version: version(g), ...people(g.doc, who), ...(g.doc.permissions && { open: g.doc.permissions.some((p) => p.type === 'anyone') }) }] : [] })
    },

    async version(id: string): Promise<Version | null> { const g = await lookup(id); return g?.doc ? version(g) : null },

    async read(id: string): Promise<{ doc: Doc; version: Version } | null> {
      const g = await lookup(id)
      if (!g?.doc) return null
      // taken before the content: if somebody writes in between, the next look finds a newer version
      const v = version(g)
      const doc = await content(g.doc)
      if (doc.id !== id) throw new DriveError(words.wrongSpace)
      return { doc, version: v }
    },

    write: (doc: Doc): Promise<Version> => inTurn(doc.id, async () => {
      await mine()
      const k = known.get(doc.id), g = k?.doc ? k : await lookup(doc.id)
      const body = new Blob([JSON.stringify(doc)], { type: JSON_TYPE })
      if (g?.doc) {
        try {
          g.doc = await http.replace(g.doc.id, body)
          // guests need it to add a big file, and do not see it by themselves. Once: for spaces shared before there were any
          if (g.folder && g.doc.ownedByMe && g.doc.appProperties?.['folder'] !== g.folder.id) g.doc = await http.change(g.doc.id, { appProperties: { folder: g.folder.id } })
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
      for (const g of [known.get(id), undefined]) {
        const p = (g ?? await lookup(id))?.pack
        if (!p) { if (g) continue; return null }
        const at = pack.place(await readIndex(p), ref)
        if (!at) continue
        try {
          const b = await pack.open(await http.download(p.id, at.from, at.to), ref, at)
          if (b) return b
        } catch (e) { if (!(e instanceof DriveError && e.status === 416)) throw e }
      }
      return null
    },

    /** The labels of the file with the data: changing them does not touch its contents, nor its version. */
    board(id: string): Board {
      const file = async () => { await mine(); const f = known.get(id)?.doc ?? (await lookup(id))?.doc; if (!f) throw new DriveError(words.notOnDriveYet); return f.id }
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

const rev = (f: DriveFile): string => f.headRevisionId ?? f.modifiedTime ?? ''

/** The pack counts too: when an image is overwritten by somebody else, its author has to notice and send it again. */
const version = (g: Found): Version => `${g.doc ? rev(g.doc) : ''}/${g.pack ? rev(g.pack) : ''}`

async function indexSize(b: Blob): Promise<number> {
  const r = pack.readIndex(new Uint8Array(await b.slice(0, 8).arrayBuffer()))
  return typeof r === 'number' ? r : r.start
}

/** Names only. For accounts without a name Google shows the e-mail address, which must not travel. */
function people(f: DriveFile, me: string): { people?: Person[] } {
  const p = f.permissions?.filter((x) => (x.type === 'user' || x.type === 'group') && !x.deleted)
  return p?.length ? { people: p.map((x) => ({ id: x.id, name: x.displayName && !x.displayName.includes('@') ? x.displayName : words.nameless, ...(x.id === me && { me: true }) })) } : {}
}
