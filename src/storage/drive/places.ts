import { words } from '../../core/words.ts'
import { FOLDER_TYPE, PERSONAL, oldest, type Found, type Kind, type Label } from './documents.ts'
import { DriveError, isBusy, isGone } from './errors.ts'
import type { DriveFile, Http } from './http.ts'

/** Everything of one person is in here. A name like that of the app, the same in every language. */
const HOME = 'spaces'
/**
 * The map goes in later than the rest. An app of before (0.8.0) does not take a map that is in a folder, and would make another: until all of a person's devices
 * have been opened again, it stays where that one looks for it. With 0 it goes in at once.
 */
export const MAP_WAITS = 14 * 86_400_000
/**
 * Whether what others can already open is moved in too. Not yet: Google does not say that the permissions given to a file or a folder by itself are still there
 * after a move, and moving it back would not give them again: somebody would be out until invited again. `tests/real` tries it with two accounts. A space made
 * inside "spaces" and shared later has nothing to do with this: it is already in its place.
 */
export const SHARED_MOVES = false

/** Refused to this person, whatever it is about. That Drive is asked too much is `isBusy`. */
const FOR_ALL = new Set(['dailyLimitExceeded', 'storageQuotaExceeded', 'domainPolicy'])

interface Around {
  found(id: string): Found | undefined
  ids(): Iterable<string>
  put(l: Label, f: DriveFile): void
  drop(id: string, file: string): void
  turn<T>(id: string, f: () => Promise<T>): Promise<T>
  /** Whose files these are, now. */
  mine(): Promise<string>
  /** How a space is called, if it is known. */
  name(id: string): string | undefined
}
interface Step { readonly f: DriveFile; readonly kind: Kind; readonly meta: Record<string, unknown>; readonly to?: string; /** It comes out of a place others can open: afterwards only its owner can. */ readonly out?: boolean }

/** A label takes 124 bytes with its name: enough of the name to see whether it is still that one. */
const cut = (name: string): string => { let s = [...name].slice(0, 100).join(''); while (new TextEncoder().encode(s).length > 100) s = [...s].slice(0, -1).join(''); return s }
/** Who can open it and what they can do, as one text. Unknown is not nobody. */
const people = (f: DriveFile): string | undefined => f.permissions?.filter((p) => !p.deleted).map((p) => `${p.id} ${p.role ?? ''}`).sort().join()
/** Only its owner can open it. When it is not known, it is not said. */
export const alone = (f: DriveFile): boolean => !!f.permissions && f.permissions.filter((p) => !p.deleted).length < 2

/** How the files of a space are called, for whoever looks at their Drive. The app finds them by their labels: a name in another language, or changed by hand, changes nothing. */
export const names = (id: string, name: string | undefined) => { const n = name?.trim() || words.spaceFile(id); return { folder: n, doc: n, pack: words.mapPictures(n), big: undefined } }

/**
 * Where things are in a person's Drive: one folder with everything in it, and in there one for each space of the map. Only the folder of a space is ever shared.
 * What was made before there was one is moved in by `tidy`, a little at a time: every step is one request that leaves everything where it can be found, so it can stop anywhere.
 */
export function places(http: Http, c: Around, sharedMoves: boolean) {
  let homes: DriveFile[] = [], making: Promise<DriveFile> | undefined, tidying: Promise<void> | undefined
  /** Better left where they are, in this visit. */
  const left = new Set<string>()
  /** Made in this visit: of these it is known that nobody else has them. */
  const born = new Set<string>()
  /** What has been moved, and who could open it: looked at once more with the next list, in case the permissions of a moved file are worked out later. */
  const moved = new Map<string, { id: string; kind: Kind; /** What goes back. */ file: string; was: string; from: string; to: string; look: number }>()
  let looks = 0

  /** One that others can open is not it, whoever shared it: what is private would be seen. */
  const home = (): DriveFile | undefined => oldest(homes.filter((f) => alone(f) || (!f.permissions && born.has(f.id))))
  const isHome = (f: DriveFile): boolean => f.mimeType === FOLDER_TYPE && !!f.ownedByMe && f.appProperties?.['kind'] === HOME && !f.appProperties['doc']

  function open(): Promise<DriveFile> {
    const h = home()
    return h ? Promise.resolve(h) : making ??= make().finally(() => { making = undefined })
  }
  async function make(): Promise<DriveFile> {
    const made = await http.create({ name: HOME, mimeType: FOLDER_TYPE, appProperties: { kind: HOME } })
    born.add(made.id)
    // another device may have made one at the same moment: the older is the one, and mine, where nothing has been put yet, goes
    homes = (await http.list()).filter(isHome)
    const first = home()
    if (first && first.id !== made.id) { homes = homes.filter((f) => f.id !== made.id); await http.change(made.id, { trashed: true }); return first }
    // where loose files are: written down, because the person may take this folder elsewhere
    const top = made.parents?.[0], h = top ? await http.change(made.id, { appProperties: { top } }) : made
    homes = [...homes.filter((f) => f.id !== h.id), h]
    return h
  }

  /** The folder of a space, made if it is not there. */
  async function folder(id: string, name: string | undefined): Promise<DriveFile> {
    const there = c.found(id)?.folder
    if (there) return there
    const h = await open(), n = names(id, name).folder
    const f = await http.create({ name: n, mimeType: FOLDER_TYPE, parents: [h.id], appProperties: { doc: id, kind: 'folder', home: h.id, called: cut(n) } })
    c.put({ doc: id, kind: 'folder' }, f)
    return f
  }

  /** What is still to be put in its place. Asks nothing. `null`: its folder is not there yet. */
  function steps(id: string, h: DriveFile): readonly Step[] | null {
    const g = c.found(id), top = h.appProperties?.['top'] ?? h.parents?.[0]
    // what others have made is in their Drive; and what has been put somewhere by hand stays there
    const loose = (f: DriveFile): boolean => !!f.ownedByMe && !!top && f.parents?.length === 1 && f.parents[0] === top
    if (!g?.doc?.ownedByMe || left.has(id)) return []
    if (id === PERSONAL) {
      // somebody has shared by hand the folder it is in: it goes to the new one, as it is, and is mine alone again
      const at = homes.find((x) => x.id === g.doc!.parents?.[0] && x.id !== h.id && x.permissions && !alone(x))
      if (at) return ([['doc', g.doc], ['pack', g.pack]] as const).flatMap(([kind, f]) => (f?.ownedByMe && f.parents?.[0] === at.id && people(f) === people(at) ? [{ f, kind, meta: {}, to: h.id, out: true }] : []))
      // an app of before is still in use: it would look for its map where it left it
      if (g.more?.length || http.now() - Date.parse(h.createdTime) < MAP_WAITS) return []
      return ([['doc', g.doc], ['pack', g.pack]] as const).flatMap(([kind, f]) => (f && loose(f) && alone(f) ? [{ f, kind, meta: {}, to: h.id }] : []))
    }
    const { folder: own } = g
    if (!sharedMoves && g.all.some((f) => (f.ownedByMe || (own && f.parents?.includes(own.id))) && !alone(f))) return []
    if (!own) return loose(g.doc) && alone(g.doc) ? null : []
    const all: Step[] = [], was = own.appProperties?.['called'], name = c.name(id), now = names(id, name)
    // both are in the same place, and who is alone in one of them has shared the other by itself: it stays open to the same people, wherever it goes
    if (!own.appProperties?.['home'] ? loose(own) : own.parents?.[0] !== h.id && homes.some((x) => x.id === own.parents?.[0])) all.push({ f: own, kind: 'folder', meta: { appProperties: { home: h.id, called: cut(own.name ?? '') } }, to: h.id })
    const renamed = was !== undefined && !!name?.trim() && cut(now.folder) !== was
    for (const f of g.all) {
      const kind = g.kinds.get(f.id)!
      if (!f.ownedByMe || kind === 'folder') continue
      const moves = loose(f) && people(f) !== undefined && people(f) === people(own), called = kind === 'big' ? undefined : (name?.trim() ? now : names(id, own.name))[kind]
      // only a name that came from here is changed
      const ours = kind !== 'big' && (moves || (renamed && cut(f.name ?? '') === cut(names(id, was)[kind])))
      if (moves || (ours && renamed)) all.push({ f, kind, meta: { ...(ours && called && { name: called }), ...(moves && { appProperties: { folder: own.id, ...(kind !== 'big' && mate(g, kind)) } }) }, ...(moves && { to: own.id }) })
    }
    // last, so that if it stops before, the others are done the next time
    if (renamed) all.push({ f: own, kind: 'folder', meta: { appProperties: { called: cut(now.folder) }, ...(cut(own.name ?? '') === was && { name: now.folder }) } })
    return all
  }
  const mate = (g: Found, kind: 'doc' | 'pack' | 'folder'): Record<string, string> => { const m = kind === 'doc' ? g.pack : g.doc; return m ? { mate: m.id } : {} }

  async function settle(id: string): Promise<void> {
    const h = await open()
    for (const { f, kind, meta, to, out } of steps(id, h) ?? []) try {
      if (to) {
        // the list may be some time old, and somebody may have been let in meanwhile, by hand: then the next look decides
        const it = await http.get(f.id)
        if (it.trashed || people(it) !== people(f) || it.parents?.join() !== f.parents?.join()) { if (!it.trashed) c.put({ doc: id, kind }, it); return }
      }
      const from = f.parents?.join(',') ?? '', now = await http.change(f.id, meta, to ? { addParents: to, removeParents: from } : {})
      // it should not happen: then it goes back where it was, and stays there
      if (to && (out ? !alone(now) : people(f) !== people(now))) return await back(id, kind, f.id, from, to)
      // with a folder go the files in it, and one of them may have been opened to somebody by itself
      if (to && !out) for (const x of [f, ...(kind === 'folder' ? c.found(id)?.all.filter((x) => x.parents?.includes(f.id)) ?? [] : [])]) moved.set(x.id, { id, kind, file: f.id, was: people(x) ?? '', from, to, look: looks })
      c.put({ doc: id, kind }, now)
    } catch (e) { if (!isGone(e)) throw e }
  }

  async function back(id: string, kind: Kind, file: string, from: string, to: string): Promise<void> {
    left.add(id); c.put({ doc: id, kind }, await http.change(file, { appProperties: kind === 'folder' ? { home: null } : { folder: null } }, { addParents: from, removeParents: to }))
  }
  /** Somebody who could open it no longer can, and it was not seen at once. Who is there now and was not has been let in by the person: the folder it is in is mine alone. */
  async function again(): Promise<void> {
    for (const [file, m] of moved) if (looks > m.look) {
      moved.delete(file)
      const there = c.found(m.id)?.all, f = there?.find((x) => x.id === file), now = f && people(f)?.split(',')
      if (now && there?.find((x) => x.id === m.file)?.parents?.[0] === m.to && m.was.split(',').some((p) => !now.includes(p))) await one(m.id, () => back(m.id, m.kind, m.file, m.from, m.to))
    }
  }

  async function all(): Promise<void> {
    await again()
    const who = await c.mine(), h = home(), made = new Map<string, string>()
    for (const id of [...c.ids()].filter((id) => !h || steps(id, h) === null)) {
      if (await c.mine() !== who) return
      await one(id, async () => { if (left.has(id) || !c.found(id)?.doc?.ownedByMe) return; const at = await open(); if (steps(id, at) === null) made.set(id, (await folder(id, c.name(id))).id) })
    }
    if (made.size) await single(made)
    for (const id of [...c.ids()].filter((id) => (h ? steps(id, h)?.length !== 0 : c.found(id)?.doc?.ownedByMe && !left.has(id)))) {
      if (await c.mine() !== who) return
      await one(id, () => settle(id))
    }
  }
  /** What is refused for one says nothing of the others; what is refused to everybody, or did not arrive, ends it here. */
  const one = (id: string, f: () => Promise<void>): Promise<void> => c.turn(id, f).catch((e) => { if (!(e instanceof DriveError) || e.status < 400 || e.status > 404 || e.status === 401 || isBusy(e) || FOR_ALL.has(e.reason)) throw e; left.add(id) })
  /** Another device may be making the same ones now: the older of two stays, and who has made the other takes it away while there is still nothing in it. One look for all of them. */
  async function single(made: ReadonlyMap<string, string>): Promise<void> {
    const files = await http.list()
    for (const [id, mine] of made) await one(id, async () => {
      const same = files.filter((f) => f.mimeType === FOLDER_TYPE && f.ownedByMe && f.appProperties?.['doc'] === id && f.appProperties['kind'] === 'folder'), first = oldest(same), f = same.find((x) => x.id === mine)
      if (!first || !f || first.id === mine || !alone(f) || f.description || files.some((x) => x.parents?.includes(mine))) return
      await http.change(mine, { trashed: true }); c.drop(id, mine); c.put({ doc: id, kind: 'folder' }, first)
    })
  }

  /** What to write on the folder so that it has the name the space has now: nothing when a person has given it one of theirs. */
  function rename(f: DriveFile, id: string, name: string): { name: string; appProperties: Record<string, string> } | undefined {
    const n = names(id, name).folder, was = f.appProperties?.['called']
    return was !== undefined && was !== cut(n) && cut(f.name ?? '') === was ? { name: n, appProperties: { called: cut(n) } } : undefined
  }

  return {
    open, folder, rename,
    /** Those among these files, which are all there are. */
    seen(files: readonly DriveFile[]): void { homes = files.filter(isHome); looks++ },
    isHome,
    /** One at a time, behind everything else. What does not work now is done after the next look at the list. */
    tidy: (): Promise<void> => tidying ??= all().catch(() => {}).finally(() => { tidying = undefined }),
  }
}
