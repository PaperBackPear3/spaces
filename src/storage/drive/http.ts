import { words } from '../../core/words.ts'
import type { Door } from '../../ports/storage.ts'
import type { Browser } from './browser.ts'
import { DriveError, fromResponse, isBusy, offline } from './errors.ts'
import type { Session } from './session.ts'

const HOST = 'https://www.googleapis.com'
/** Above this size Drive only takes resumable uploads. */
const SMALL = 5 * 1024 * 1024
const TRIES = 5
const LONGEST_WAIT = 60_000
/** For how long, after it has asked to slow down, nobody is in a hurry. */
const REST = 180_000
/** Drive wants multiples of 256 KB. Small enough for a slow line to get one through in time, and to lose little when it drops. */
const PIECE = 8 * 1024 * 1024

export interface DriveFile {
  readonly id: string
  readonly name?: string
  readonly mimeType: string
  /** Bytes, as text. Folders have none. */
  readonly size?: string
  readonly createdTime: string
  readonly modifiedTime?: string
  readonly headRevisionId?: string
  /** Of what is inside. Drive does not promise it. */
  readonly sha256Checksum?: string
  readonly ownedByMe?: boolean
  readonly owners?: readonly { readonly permissionId?: string }[]
  readonly trashed?: boolean
  readonly parents?: readonly string[]
  readonly webViewLink?: string
  readonly description?: string
  readonly appProperties?: Readonly<Record<string, string>>
  readonly permissions?: readonly { readonly id: string; readonly displayName?: string; readonly type: string; readonly role?: string; readonly deleted?: boolean }[]
}
const FIELDS = 'id,name,mimeType,size,createdTime,modifiedTime,headRevisionId,sha256Checksum,ownedByMe,owners(permissionId),trashed,parents,webViewLink,description,appProperties,permissions(id,displayName,type,role,deleted)'

interface Ask { method?: string; query?: Record<string, string>; headers?: Record<string, string>; body?: Blob | string; slow?: boolean; /** Half of something is an answer too. */ part?: boolean }

export type Http = ReturnType<typeof http>
interface Me { readonly permissionId: string; readonly displayName?: string; readonly emailAddress?: string }

/** The few Drive calls this provider needs. Every refusal comes out as a `DriveError`. */
/** With a key instead of a session it can only read what is open to everybody. */
export function http(browser: Browser, session: Session | { readonly key: string }) {
  const key = 'key' in session ? session.key : undefined
  let check: (account: string) => Promise<void> = async () => {}
  let inside: { readonly token: string; readonly me: Promise<Me> } | undefined
  /**
   * The door. A token is of one person: who it is of is asked once, and until the app has said yes nothing else is asked with it.
   * It is here because everything goes by here: whoever adds a call, or another way to get a token, has nothing to remember.
   */
  async function enter(): Promise<{ readonly token: string; readonly me: Me }> {
    const s = session as Session
    for (;;) {
      const token = s.token()
      if (inside?.token !== token) {
        const now = inside = { token, me: whose(token) }
        now.me.catch(() => { if (inside === now) inside = undefined })
      }
      const me = await inside.me
      // while it was being asked another one may have arrived
      if (s.token() === token) return { token, me }
    }
  }
  async function whose(token: string): Promise<Me> {
    const r = await patiently(() => once('/drive/v3/about', { query: { fields: 'user(permissionId,displayName,emailAddress)' } }, token)), me = (await r.json() as { user?: Me }).user
    if (!me?.permissionId) throw new DriveError(words.driveRefused, { cause: new Error('no account') })
    await check(me.permissionId)
    return me
  }

  async function once(path: string, o: Ask = {}, only?: string): Promise<Response> {
    const token = key ? '' : only ?? (await enter()).token
    const url = path.startsWith(`${HOST}/`) ? path : `${HOST}${path}?${new URLSearchParams({ ...o.query, ...(key && { key }) })}`
    if (!url.startsWith(`${HOST}/`)) throw new DriveError(words.driveRefused)
    let r: Response
    try {
      r = await browser.fetch(url, {
        method: o.method ?? 'GET',
        headers: { ...o.headers, ...(!key && { Authorization: `Bearer ${token}` }) },
        // what is open to everybody may be kept along the way, and would arrive old; what is not, the browser would keep on the device after signing out
        cache: 'no-store' as const, ...(key && { credentials: 'omit' as const }),
        ...(o.body !== undefined && { body: o.body }),
        // without a limit one lost answer would stop every later save
        signal: AbortSignal.timeout(o.slow ? 300_000 : 30_000),
      })
    } catch (e) { throw offline(e) }
    if (r.ok || (o.part && r.status === 308)) return r
    if (r.status === 401 && !('key' in session)) session.expire(token)
    const error = await fromResponse(r)
    throw isBusy(error) ? new Busy(error, retryAfter(r, browser.now())) : error
  }

  let busy = -Infinity
  async function patiently<T>(attempt: () => Promise<T>): Promise<T> {
    for (let n = 1; ; n++) {
      try { return await attempt() } catch (e) {
        if (!(e instanceof Busy)) throw e
        busy = browser.now()
        const wait = Math.max(e.after, 500 * 2 ** n * (0.5 + browser.random() / 2))
        if (n === TRIES || wait > LONGEST_WAIT) throw e.error
        await browser.wait(wait)
      }
    }
  }

  const call = (path: string, o?: Ask) => patiently(() => once(path, o))
  const file = async (r: Promise<Response>) => await (await r).json() as DriveFile

  /** With a chosen `id` Drive refuses a second copy, so a create can be tried again without making duplicates. */
  async function upload(method: 'POST' | 'PATCH', id: string, content: Blob, meta?: object): Promise<DriveFile> {
    const path = `/upload/drive/v3/files${method === 'PATCH' ? `/${id}` : ''}`
    if (content.size > SMALL) {
      return file(patiently(async () => {
        // starting over is simpler than resuming, and the result is the same
        const start = await once(path, {
          method, query: { uploadType: 'resumable', fields: FIELDS },
          headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': content.type, 'X-Upload-Content-Length': String(content.size) },
          body: JSON.stringify(meta ?? {}),
        })
        const to = start.headers.get('Location')
        if (!to) throw new DriveError(words.driveRefused, { cause: new Error('no upload address') })
        return once(to, { method: 'PUT', body: content, slow: true })
      }))
    }
    if (!meta) return file(call(path, { method, query: { uploadType: 'media', fields: FIELDS }, headers: { 'Content-Type': content.type }, body: content, slow: true }))
    const edge = `spaces-${crypto.randomUUID()}`
    const body = new Blob([
      `--${edge}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${edge}\r\nContent-Type: ${content.type}\r\n\r\n`,
      content, `\r\n--${edge}--`,
    ])
    return file(call(path, { method, query: { uploadType: 'multipart', fields: FIELDS }, headers: { 'Content-Type': `multipart/related; boundary=${edge}` }, body, slow: true }))
  }

  /**
   * A big one, piece by piece: what has arrived is not sent again. The file appears only when the last piece is there,
   * so one left halfway leaves nothing. `null` when `stop` says so.
   */
  async function sendInPieces(meta: object, content: Blob, progress?: (part: number) => void, stop?: () => boolean): Promise<DriveFile | null> {
    const start = await call('/upload/drive/v3/files', {
      method: 'POST', query: { uploadType: 'resumable', fields: FIELDS },
      headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': content.type || 'application/octet-stream', 'X-Upload-Content-Length': String(content.size) }, body: JSON.stringify(meta),
    }), to = start.headers.get('Location'), all = content.size
    if (!to) throw new DriveError(words.driveRefused, { cause: new Error('no upload address') })
    let from = 0, failures = 0, ask = false
    for (;;) {
      if (stop?.()) return null
      const end = Math.min(from + PIECE, all), body = ask ? '' : content.slice(from, end)
      try {
        const r = await once(to, { method: 'PUT', part: true, slow: true, body, headers: { 'Content-Range': ask ? `bytes */${all}` : `bytes ${from}-${end - 1}/${all}` } })
        if (r.status !== 308) return await r.json() as DriveFile
        const got = /-(\d+)$/.exec(r.headers.get('Range') ?? '')
        // no answer about how much has arrived: after a piece that went well, all of it; when asking, nothing
        from = got ? Number(got[1]) + 1 : ask ? 0 : end
        ask = false; failures = 0; progress?.(from / all)
      } catch (e) {
        const lost = e instanceof Busy || (e instanceof DriveError && e.reason === 'offline')
        if (!lost || ++failures === TRIES) throw e instanceof Busy ? e.error : e
        await browser.wait(Math.max(e instanceof Busy ? e.after : 0, 500 * 2 ** failures * (0.5 + browser.random() / 2)))
        ask = true // some of it may have arrived all the same
      }
    }
  }

  const get = (id: string, fields = FIELDS) => file(call(`/drive/v3/files/${id}`, { query: { fields } }))

  return {
    get,
    async list(): Promise<DriveFile[]> {
      const all: DriveFile[] = []
      let page: string | undefined
      do {
        const r = await call('/drive/v3/files', { query: { q: 'trashed=false', spaces: 'drive', pageSize: '1000', fields: `nextPageToken,files(${FIELDS})`, ...(page && { pageToken: page }) } })
        const b = await r.json() as { files?: DriveFile[]; nextPageToken?: string }
        all.push(...(b.files ?? []))
        page = b.nextPageToken
      } while (page)
      return all
    },
    async create(meta: object, content?: Blob): Promise<DriveFile> {
      const ids = await (await call('/drive/v3/files/generateIds', { query: { count: '1', space: 'drive', type: 'files' } })).json() as { ids: string[] }
      const id = ids.ids[0]!
      try {
        if (content) return await upload('POST', id, content, { ...meta, id })
        return await file(call('/drive/v3/files', { method: 'POST', query: { fields: FIELDS }, headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify({ ...meta, id }) }))
      } catch (e) {
        // the first try had worked and only its answer was lost
        if (e instanceof DriveError && e.status === 409) return get(id)
        throw e
      }
    },
    sendInPieces,
    replace: (id: string, content: Blob) => upload('PATCH', id, content),
    change: (id: string, meta: object, query: Record<string, string> = {}) =>
      file(call(`/drive/v3/files/${id}`, { method: 'PATCH', query: { ...query, fields: FIELDS }, headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(meta) })),
    /** For whoever has the link, only to look. It cannot be found by searching. */
    open: (id: string) => call(`/drive/v3/files/${id}/permissions`, { method: 'POST', query: { fields: 'id' }, headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify({ type: 'anyone', role: 'reader', allowFileDiscovery: false }) }),
    unshare: (id: string, permission: string) => call(`/drive/v3/files/${id}/permissions/${permission}`, { method: 'DELETE' }),
    /** Who is let in can change things too. With `message` Google writes to them, and those words are in its mail. */
    share: (id: string, email: string, message?: string) =>
      call(`/drive/v3/files/${id}/permissions`, { method: 'POST', query: { fields: 'id', sendNotificationEmail: String(message !== undefined), ...(message !== undefined && { emailMessage: message }) }, headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify({ type: 'user', role: 'writer', emailAddress: email }) }),
    /** `to` is included. A server that ignores the range sends everything: the caller gets the same bytes. */
    async download(id: string, from?: number, to?: number): Promise<Blob> {
      const part = from !== undefined && to !== undefined
      const r = await call(`/drive/v3/files/${id}`, { query: { alt: 'media' }, slow: true, ...(part && { headers: { Range: `bytes=${from}-${to}` } }) })
      let b: Blob
      try { b = await r.blob() } catch (e) { throw offline(e) }
      return part && r.status === 200 ? b.slice(from, to + 1) : b
    },
    /** The id under which this person appears in `permissions`, and the name and address of their account. */
    me: async () => (await enter()).me,
    now: () => browser.now(),
    enter,
    /** Not long ago it asked to slow down, even if at the next try it said yes. */
    tired: () => browser.now() - busy < REST,
    door: { guard: (f) => { check = f }, open: async () => { await enter() } } satisfies Door,
  }
}

class Busy extends Error {
  readonly error: DriveError
  readonly after: number
  constructor(error: DriveError, after: number) { super(error.message); this.error = error; this.after = after }
}

/** Seconds or a date, as HTTP allows. */
function retryAfter(r: Response, now: number): number {
  const h = r.headers.get('Retry-After')
  if (!h) return 0
  const ms = /^\d+$/.test(h) ? Number(h) * 1000 : Date.parse(h) - now
  return ms > 0 ? ms : 0
}
