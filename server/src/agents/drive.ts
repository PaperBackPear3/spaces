import { TIE, read, type Doc } from '../../../src/core/document.ts'
import { speak } from '../../../src/core/words.ts'
import en from '../../../src/languages/en.ts'
import type { Tie, Ties } from '../../../src/ports/storage.ts'
import { PERSONAL, documents } from '../../../src/storage/drive/documents.ts'
import { DriveError, isBusy } from '../../../src/storage/drive/errors.ts'
import { http } from '../../../src/storage/drive/http.ts'
import { large } from '../../../src/storage/drive/large.ts'
import { Refusal } from '../refusal.ts'
import { SCOPE, configured, renewPlain, startPlain } from '../signin/google.ts'
import type { Shelf, Shown } from './shelf.ts'
import type { Place } from './storages.ts'

// what Drive says is for people, and here nobody sees it: the same for everybody, so it can be chosen once
speak(en)

/** Whoever asks waits a few seconds, not a minute: past this it is better to say that Drive is busy. */
const PATIENCE = 4_000
/** And for one answer of Drive. The app waits much longer, because it sends photos; here there is only what is written. */
const ANSWER = 10_000
/** The biggest space that is read here: some thousands of cards. Somebody else can write in a shared one, as much as they like. */
const BIG = 2_000_000
/** How many are opened only to know their name. */
const NAMED = 15

const wait = (ms: number): Promise<void> => (ms > PATIENCE ? Promise.reject(new Refusal('busy')) : new Promise((ok) => { setTimeout(ok, ms) }))
const net = { fetch: (url: string, init: RequestInit) => fetch(url, { ...init, signal: AbortSignal.any([AbortSignal.timeout(ANSWER), ...(init.signal ? [init.signal] : [])]) }), now: () => Date.now(), wait, random: () => Math.random() }

async function told<T>(f: () => Promise<T>): Promise<T> {
  try { return await f() } catch (e) {
    if (e instanceof Refusal) throw e
    if (!(e instanceof DriveError) || isBusy(e) || e.reason === 'offline') throw new Refusal('busy')
    throw new Refusal(e.status === 401 ? 'ended' : 'no')
  }
}

/** What the person's map says about which file is which space, only to be read: otherwise a file made by somebody else could pass for one of theirs. */
function written(map: Doc): Ties {
  const all = new Map<string, Tie>()
  for (const id in map.objects) { const o = id.startsWith(TIE) ? read(map, id) : undefined; if (typeof o?.['doc'] === 'string') all.set(id.slice(TIE.length), { doc: o['doc'], kind: String(o['kind']), by: String(o['by']) }) }
  const big = (way: string): string | undefined => { const d = read(map, `big_${way}`)?.['doc']; return typeof d === 'string' ? d : undefined }
  return { rev: () => 0, get: (f) => all.get(f), of: (d) => [...all.values()].filter((t) => t.doc === d), set() {}, big, link: () => undefined }
}

/** The file is called like its space. The older ones end like a file does, and one without a name carries its number. */
const called = (file: string | undefined, id: string): string | null => { const n = file?.replace(/\.json$/i, '').trim(); return n && !n.includes(id) ? n : null }

/** The app's own way of finding and writing files, one for each request: nothing of one person is there for the next. */
function open(token: string): Shelf {
  const h = http(net, { token: () => token, expire() {} }), docs = documents(h), big = large(h, docs)
  let first: Promise<ReadonlySet<string>> | undefined
  /** The map comes before everything. On it are the places of the spaces; one that is only looked at, through a link, is not there for an agent. */
  const mine = (): Promise<ReadonlySet<string>> => first ??= (async () => {
    const map = (await docs.read(PERSONAL))?.doc
    if (!map) return new Set<string>()
    docs.ties.use(written(map))
    return new Set([PERSONAL, ...Object.keys(map.objects).filter((id) => { const o = read(map, id); return o?.type === 'place' && !o['watch'] })])
  })()
  return {
    me: () => told(() => docs.mine()),
    spaces: () => told(async () => {
      const ids = await mine(), here = new Map((await docs.list()).map((e) => [e.id, e]))
      // the file is called like its space: reading every one of them only for the name would be too much for one answer
      const all = [...ids].flatMap((id) => { const e = here.get(id), f = docs.seen(id)?.doc; return e && f && id !== PERSONAL ? [{ id, f, name: called(f.name, id), shared: (e.people?.length ?? 0) > 1 }] : [] })
      // not when it is of somebody else, or an old one: whoever gives the space another name cannot always give it to the file
      const real = new Map(await Promise.all(all.filter(({ f }) => (!f.ownedByMe || /\.json$/i.test(f.name ?? '')) && Number(f.size ?? 0) <= BIG).slice(0, NAMED).map(async ({ id, f }) => { const n = await docs.content(f).then((d) => read(d, id)?.['name'], () => undefined); return [id, typeof n === 'string' ? n.trim().slice(0, 200) || null : undefined] as const })))
      return all.map(({ id, name, shared }): Shown => { const n = real.get(id); return { id, name: n === undefined ? name : n, shared } })
    }),
    read: (id) => told(async () => {
      if (!(await mine()).has(id)) return null
      if (Number(docs.seen(id)?.doc?.size ?? 0) > BIG) throw new Refusal('big')
      return (await docs.read(id))?.doc ?? null
    }),
    look: (id) => told(async () => {
      const f = (await mine()).has(id) ? docs.seen(id)?.doc : undefined
      if (Number(f?.size ?? 0) > BIG) throw new Refusal('big')
      const d = f ? await docs.content(f) : null
      return d?.id === id ? d : null
    }),
    write: (doc) => told(async () => { if (!docs.seen(doc.id)?.doc) throw new Refusal('no'); await docs.write(doc) }),
    create: (doc) => told(async () => { await mine(); if (docs.seen(doc.id)?.doc) throw new Refusal('no'); await docs.write(doc) }),
    file: (id, ref) => told(async () => ((await mine()).has(id) ? docs.getFile(id, ref) : null)),
    page: (way) => big.page(way),
    room: (id) => told(async () => `drive ${await docs.fileOf(id)}`),
  }
}

const WINDOW = 'https://accounts.google.com/o/oauth2/v2/auth'

export const drive: Place = {
  ready: configured,
  site: 'https://accounts.google.com',
  // asked every time: only then does Google give a permission that lasts, and the person sees which account it is
  window: (env, back, state) => `${WINDOW}?${new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID!, redirect_uri: back, response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent select_account', state })}`,
  code: (a) => { const c = a.get('code'), s = a.get('scope'); return c && c.length <= 1024 && (s === null || s.split(' ').includes(SCOPE)) ? c : null },
  async start(env, code, back) { const { given, refresh } = await startPlain(env, code, back); return { token: given.token, seconds: given.seconds, long: refresh } },
  renew: renewPlain,
  open,
}
