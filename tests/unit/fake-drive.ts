import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import type { Browser, Picked, PickOptions, Token } from '../../src/storage/drive/browser.ts'

interface FakeFile {
  id: string; name: string; mimeType: string; owner: string; createdTime: string; rev: number; content: Uint8Array
  trashed: boolean; parents: string[]; appProperties: Record<string, string>; description?: string
  /** Who the owner shared it with, in Drive. */
  shared: Map<string, 'writer' | 'reader'>
  /** Who opened it to this app: the `drive.file` scope sees nothing else. */
  granted: Set<string>
}

type Answer = (url: string, init: RequestInit) => Response | Promise<Response | void> | void

const FOLDER = 'application/vnd.google-apps.folder'
export const CONFIG = { clientId: '0-fake.apps.googleusercontent.com', apiKey: 'fake-key', appId: '0' }
export const mail = (user: string) => `${user}@example.com`

/**
 * Drive as this provider sees it through `fetch`: one app, many people, access given file by file.
 * It is written from Google's documentation, not from Google's behaviour: it proves the logic, not the service.
 */
export class FakeDrive {
  readonly files = new Map<string, FakeFile>()
  /** One line for each request: `METHOD path`, without the query. */
  readonly log: string[] = []
  /** The worst case: labels written by one person are not visible to the others. */
  hideLabels = false
  now = Date.parse('2027-01-01T10:00:00Z')
  #tokens = new Map<string, string>()
  #ids = new Set<string>()
  #uploads = new Map<string, { user: string; method: string; id: string; meta: Record<string, unknown>; got: Uint8Array; made?: string }>()
  #n = 0
  #rules: { match: RegExp; answer: Answer }[] = []

  /** The next request that matches gets this answer; with no answer it goes on as usual, after the function. */
  next(match: RegExp, answer: Answer): void { this.#rules.push({ match, answer }) }
  refuse(match: RegExp, status: number, reason = '', headers: Record<string, string> = {}, message = reason): void { this.next(match, () => refusal(status, reason, message, headers)) }

  token(user: string): Token {
    const value = `ya29.fake-${user}-${++this.#n}`
    this.#tokens.set(value, user)
    return { value, seconds: 3600 }
  }
  revoke(user: string): void { for (const [t, u] of this.#tokens) if (u === user) this.#tokens.delete(t) }

  /** What the person does in Drive's own page. */
  /** What Google would have sent. */
  readonly mails: { to: string; text: string }[] = []
  share(id: string, user: string, role: 'writer' | 'reader' = 'writer'): void { this.files.get(id)!.shared.set(user, role) }
  grant(id: string, user: string): void { if (this.#role(this.files.get(id)!, user)) this.files.get(id)!.granted.add(user) }

  /** What the Picker lists: these files, or those of these types that others have shared. Every file is there, also the ones inside a shared folder: whether Google lists those is still to be seen. */
  shown(o: Pick<PickOptions, 'ids' | 'types' | 'folder'>, user: string): Picked[] {
    const l = o.ids ? o.ids.flatMap((id) => this.files.get(id) ?? []) : [...this.files.values()].filter((f) => o.types!.includes(f.mimeType) && (o.folder ? f.parents.includes(o.folder) : f.owner !== user))
    return l.filter((f) => this.#role(f, user) && !this.#trashed(f)).map((f) => ({ id: f.id, folder: f.parents[0]! }))
  }

  #role(f: FakeFile, user: string): 'owner' | 'writer' | 'reader' | undefined {
    if (f.owner === user) return 'owner'
    // whoever is in a folder is in all that is inside, however deep; and who owns it can do there what those they let in can do
    return f.shared.get(user) ?? f.parents.map((p) => this.files.get(p)).map((p) => { const r = p && this.#role(p, user); return r === 'owner' ? 'writer' : r }).find(Boolean)
  }
  #trashed(f: FakeFile): boolean { return f.trashed || this.#above(f).some((p) => p.trashed) }
  #above(f: FakeFile): FakeFile[] { return f.parents.flatMap((p) => this.files.get(p) ?? []).flatMap((p) => [p, ...this.#above(p)]) }

  #show(f: FakeFile, user: string): object {
    const people = new Map([[f.owner, 'owner'], ...this.#above(f).flatMap((p) => [...p.shared]), ...f.shared])
    return {
      id: f.id, name: f.name, mimeType: f.mimeType, createdTime: f.createdTime, trashed: this.#trashed(f), ownedByMe: f.owner === user, isAppAuthorized: f.granted.has(user), capabilities: { canEdit: this.#role(f, user) !== 'reader' }, owners: [{ permissionId: `p-${f.owner}` }],
      ...(f.mimeType !== FOLDER && { headRevisionId: `r${f.rev}`, sha256Checksum: createHash('sha256').update(f.content).digest('hex'), size: String(f.content.length) }),
      webViewLink: `https://drive.google.com/fake/${f.id}`, ...(f.description && { description: f.description }),
      ...(f.owner === user && { parents: f.parents }),
      ...((!this.hideLabels || f.owner === user) && { appProperties: f.appProperties }),
      // more than what is asked for, addresses included: the provider must not let them through
      ...(this.#role(f, user) !== 'reader' && { permissions: [...people].map(([u, role]) => u === 'anyone' ? { id: 'anyoneWithLink', type: 'anyone', role } : ({ id: `p-${u}`, type: 'user', role, displayName: u === 'nameless' ? mail(u) : u.toUpperCase(), emailAddress: mail(u) })) }),
    }
  }

  readonly fetch = async (url: string, init: RequestInit): Promise<Response> => {
    const u = new URL(url), method = init.method ?? 'GET', headers = new Headers(init.headers), line = `${method} ${u.pathname}`
    assert.equal(u.origin, 'https://www.googleapis.com')
    assert.ok(!/ya29|AIza/.test(url), 'credentials in the address')
    this.log.push(line)
    this.now += 10
    const rule = this.#rules.findIndex((r) => r.match.test(`${line}${u.search}`))
    if (rule >= 0) { const r = await this.#rules.splice(rule, 1)[0]!.answer(url, init); if (r) return r }
    // with only the key of the site: whatever is open to everybody, to read
    if (u.searchParams.has('key')) {
      const f = this.files.get(u.pathname.split('/files/')[1] ?? '')
      if (method !== 'GET' || headers.has('Authorization')) return refusal(403, 'forbidden')
      if (!f || this.#role(f, 'anyone') !== 'reader') return refusal(404, 'notFound')
      f.granted.add('anyone')
      return this.#answer('anyone', method, u, headers, new Uint8Array())
    }
    const user = this.#tokens.get(headers.get('Authorization')?.replace('Bearer ', '') ?? '')
    if (!user) return refusal(401, 'authError', `Invalid Credentials for ${mail('someone')} ${headers.get('Authorization')}`)
    const body = new Uint8Array(await new Response(init.body ?? null).arrayBuffer())
    return this.#answer(user, method, u, headers, body)
  }

  #answer(user: string, method: string, u: URL, headers: Headers, body: Uint8Array): Response {
    const path = u.pathname.replace(/^(\/upload)?\/drive\/v3\//, ''), q = u.searchParams, upload = u.pathname.startsWith('/upload/')
    if (path === 'about') return Response.json({ user: { permissionId: `p-${user}`, displayName: user === 'nameless' ? mail(user) : user.toUpperCase(), emailAddress: mail(user) } })
    if (path === 'files/generateIds') {
      const ids = Array.from({ length: Number(q.get('count')) }, () => `fakeid${String(++this.#n).padStart(8, '0')}`)
      for (const id of ids) this.#ids.add(id)
      return Response.json({ ids })
    }
    if (path === 'files' && method === 'GET') {
      assert.equal(q.get('q'), 'trashed=false')
      const seen = [...this.files.values()].filter((f) => f.granted.has(user) && this.#role(f, user) && !this.#trashed(f))
      const from = Number(q.get('pageToken') ?? 0), size = 3
      return Response.json({ files: seen.slice(from, from + size).map((f) => this.#show(f, user)), ...(seen.length > from + size && { nextPageToken: String(from + size) }) })
    }
    if (upload && method === 'PUT') {
      const s = this.#uploads.get(q.get('upload_id') ?? '')
      if (!s || s.user !== user) return refusal(404, 'notFound')
      const range = /^bytes (?:(\d+)-(\d+)|\*)\/(\d+)$/.exec(headers.get('Content-Range') ?? '')
      if (!range) return this.#save(user, s.method, s.id, s.meta, body)
      if (range[1] !== undefined) {
        assert.equal(Number(range[1]), s.got.length, 'a piece starts where the one before ended'); assert.equal(Number(range[2]) - Number(range[1]) + 1, body.length)
        assert.ok(body.length % (256 * 1024) === 0 || Number(range[2]) + 1 === Number(range[3]), 'pieces of 256 KB, except the last')
        const all = new Uint8Array(s.got.length + body.length); all.set(s.got); all.set(body, s.got.length); s.got = all
      }
      if (s.got.length < Number(range[3])) return new Response(null, { status: 308, ...(s.got.length && { headers: { Range: `bytes=0-${s.got.length - 1}` } }) })
      // finished already, and asked again: the same file, not another
      if (s.made) return Response.json(this.#show(this.files.get(s.made)!, user))
      const before = new Set(this.files.keys()), r = this.#save(user, s.method, s.id, s.meta, s.got)
      s.made = [...this.files.keys()].find((k) => !before.has(k))
      return r
    }
    const id = path.split('/')[1] ?? ''
    if (upload) {
      const type = q.get('uploadType')
      if (type === 'resumable') {
        const meta = JSON.parse(new TextDecoder().decode(body) || '{}') as Record<string, unknown>
        const denied = method === 'PATCH' ? this.#denied(id, user, 'write') : this.#closed(meta, user)
        if (denied) return denied
        const key = `u${++this.#n}`
        this.#uploads.set(key, { user, method, id, meta, got: new Uint8Array() })
        assert.ok(Number(headers.get('X-Upload-Content-Length')) > 0)
        return new Response(null, { headers: { Location: `https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=${key}` } })
      }
      assert.ok(body.length <= 5 * 1024 * 1024 + 2000, 'too big for a simple upload')
      if (type === 'media') return this.#save(user, method, id, {}, body)
      const { meta, content } = multipart(headers.get('Content-Type')!, body)
      return this.#save(user, method, id, meta, content)
    }
    if (method === 'POST' && path === 'files') return this.#save(user, method, '', JSON.parse(new TextDecoder().decode(body)) as Record<string, unknown>, new Uint8Array())
    const denied = this.#denied(id, user, method === 'GET' ? 'read' : 'write')
    if (!denied && method === 'DELETE' && path.endsWith('/permissions/anyoneWithLink')) return this.files.get(id)!.shared.delete('anyone') ? new Response(null, { status: 204 }) : refusal(404, 'notFound')
    if (!denied && method === 'POST' && path.endsWith('/permissions')) {
      const p = JSON.parse(new TextDecoder().decode(body)) as { type: string; role: 'writer'; emailAddress: string; allowFileDiscovery?: boolean }
      if (p.type === 'anyone') { assert.equal(p.role as string, 'reader'); assert.equal(p.allowFileDiscovery, false); this.share(id, 'anyone', 'reader'); return Response.json({ id: 'anyoneWithLink' }) }
      const to = p.emailAddress.split('@')[0]!
      assert.equal(p.type, 'user'); assert.equal(this.files.get(id)!.owner, user)
      if (to === 'nobody' || (to === 'nomail' && q.get('sendNotificationEmail') === 'true')) return refusal(400, 'invalidSharingRequest', `Bad Request. User message: "Sorry, the items were successfully shared but emails could not be sent to ${p.emailAddress}."`)
      this.share(id, to, p.role)
      if (q.get('sendNotificationEmail') === 'true') this.mails.push({ to: p.emailAddress, text: q.get('emailMessage') ?? '' })
      return Response.json({ id: `p-${to}` })
    }
    if (denied) return denied
    const f = this.files.get(id)!
    if (method === 'GET' && q.get('alt') === 'media') {
      const r = /^bytes=(\d+)-(\d+)$/.exec(headers.get('Range') ?? '')
      if (!r) return new Response(f.content.slice())
      if (Number(r[1]) >= f.content.length) return refusal(416, 'requestedRangeNotSatisfiable')
      return new Response(f.content.slice(Number(r[1]), Number(r[2]) + 1), { status: 206 })
    }
    if (method === 'PATCH') {
      const m = JSON.parse(new TextDecoder().decode(body)) as { name?: string; description?: string; trashed?: boolean; appProperties?: Record<string, string | null> }
      if (m.trashed && f.owner !== user) return refusal(403, 'insufficientFilePermissions')
      if (m.name) f.name = m.name
      if (m.description !== undefined) f.description = m.description
      for (const [k, v] of Object.entries(m.appProperties ?? {})) {
        if (v === null) { delete f.appProperties[k]; continue }
        assert.ok(new TextEncoder().encode(k + v).length <= 124, 'a label of 124 bytes at most')
        f.appProperties[k] = v
      }
      assert.ok(Object.keys(f.appProperties).length <= 30, 'at most 30 labels')
      if (m.trashed !== undefined) f.trashed = m.trashed
      const out = q.get('removeParents')?.split(',') ?? [], into = (q.get('addParents')?.split(',') ?? []).map((p) => (p === 'root' ? `root-${user}` : p))
      const now = [...new Set([...f.parents.filter((p) => !out.includes(p)), ...into])]
      // somebody else has moved it meanwhile
      if (now.length > 1) return refusal(403, 'cannotAddParent', 'Increasing the number of parents is not allowed')
      assert.equal(now.length, 1, 'a file has one folder'); f.parents = now
    }
    return Response.json(this.#show(f, user))
  }

  #denied(id: string, user: string, what: 'read' | 'write'): Response | undefined {
    const f = this.files.get(id), role = f && this.#role(f, user)
    if (!f || !role || !f.granted.has(user)) return refusal(404, 'notFound', `File not found: ${id} for ${mail(user)}.`)
    if (what === 'write' && role === 'reader') return refusal(403, 'insufficientFilePermissions', `The user ${mail(user)} does not have sufficient permissions for file ${id}.`)
    return undefined
  }

  /** Who is let into a folder can add to it, even if the app has never been shown that folder: seen with two real accounts. */
  #closed(meta: Record<string, unknown>, user: string): Response | undefined {
    for (const p of (meta['parents'] as string[] | undefined) ?? []) {
      const f = this.files.get(p), role = f && this.#role(f, user)
      if (!role) return refusal(404, 'notFound', `File not found: ${p}.`)
      if (role === 'reader') return refusal(403, 'insufficientFilePermissions')
    }
    return undefined
  }

  #save(user: string, method: string, id: string, meta: Record<string, unknown>, content: Uint8Array): Response {
    if (method === 'PATCH') {
      const denied = this.#denied(id, user, 'write')
      if (denied) return denied
      const f = this.files.get(id)!
      f.content = content; f.rev = ++this.#n
      return Response.json(this.#show(f, user))
    }
    const m = { id: `fakeid${String(++this.#n).padStart(8, '0')}`, ...meta } as { id: string; name: string; mimeType: string; description?: string; appProperties?: Record<string, string>; parents?: string[] }
    if ('id' in meta) assert.ok(this.#ids.has(m.id), 'ids have to come from generateIds')
    if (this.files.has(m.id)) return refusal(409, 'fileIdInUse')
    const f: FakeFile = {
      id: m.id, name: m.name, mimeType: m.mimeType, owner: user, createdTime: new Date(this.now).toISOString(), rev: ++this.#n, content,
      trashed: false, parents: m.parents ?? [`root-${user}`], appProperties: m.appProperties ?? {}, shared: new Map(), granted: new Set([user]), ...(m.description && { description: m.description }),
    }
    this.files.set(f.id, f)
    return Response.json(this.#show(f, user))
  }
}

function refusal(status: number, reason: string, message = reason, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ error: { code: status, message, errors: [{ domain: 'global', reason, message }] } }), { status, headers })
}

function multipart(type: string, body: Uint8Array): { meta: Record<string, unknown>; content: Uint8Array } {
  const edge = /boundary=(.+)$/.exec(type)![1]!, text = new TextDecoder('latin1').decode(body)
  const parts = text.split(`--${edge}`)
  assert.equal(parts.length, 4)
  const start = (n: number) => parts.slice(0, n).join(`--${edge}`).length + `--${edge}`.length + parts[n]!.indexOf('\r\n\r\n') + 4
  const end = (n: number) => parts.slice(0, n + 1).join(`--${edge}`).length - 2
  return { meta: JSON.parse(new TextDecoder().decode(body.slice(start(1), end(1)))) as Record<string, unknown>, content: body.slice(start(2), end(2)) }
}

/** One person's browser: the window of Google, the Picker and the address bar, all pretend. */
export class FakeBrowser implements Browser {
  readonly drive: FakeDrive
  readonly user: string
  readonly waits: number[] = []
  readonly tabs: { url?: string; closed?: boolean }[] = []
  readonly picked: PickOptions[] = []
  readonly left: string[] = []
  /** Which files the person ticks in the Picker; null = closes it. */
  choose: (ids: readonly string[]) => readonly string[] | null = (ids) => ids
  url = 'https://app.example/spaces/'
  apple = false
  asked = 0
  #back: () => void = () => {}
  #notes = new Map<string, string>()
  readonly notes = { getItem: (k: string) => this.#notes.get(k) ?? null, setItem: (k: string, v: string) => { this.#notes.set(k, v) }, removeItem: (k: string) => { this.#notes.delete(k) } }

  readonly kept = null
  #box: Awaited<ReturnType<Browser['box']['get']>> = null
  readonly box = { get: async () => this.#box, set: async (k: Awaited<ReturnType<Browser['box']['get']>>) => { this.#box = k } }
  later(): () => void { return () => {} }
  alone<T>(f: () => Promise<T>): Promise<T> { return f() }
  /** Only where there is a server: the tests of `keeper` have their own. */
  codeClient(): Promise<() => Promise<string>> { return Promise.reject(new Error('no server here')) }

  constructor(drive: FakeDrive, user: string) { this.drive = drive; this.user = user }

  fetch(url: string, init: RequestInit): Promise<Response> { return this.drive.fetch(url, init) }
  now(): number { return this.drive.now }
  async wait(ms: number): Promise<void> { this.waits.push(ms); this.drive.now += ms }
  random(): number { return 0.5 }
  async tokenClient(): Promise<() => Promise<Token>> { return () => { this.asked++; return Promise.resolve(this.drive.token(this.user)) } }
  async pick(o: PickOptions): Promise<readonly Picked[] | null> {
    this.picked.push(o)
    const l = this.drive.shown(o, this.user), ids = this.choose(l.map((p) => p.id))
    for (const id of ids ?? []) this.drive.grant(id, this.user)
    return ids && l.filter((p) => ids.includes(p.id))
  }
  openTab() { const t: { url?: string; closed?: boolean } = {}; this.tabs.push(t); return { go: (url: string) => { t.url = url }, close: () => { t.closed = true } } }
  location(): URL { return new URL(this.url) }
  leave(url: string): void { this.left.push(url) }
  cleanUrl(url: string): void { this.url = url }
  onBack(f: () => void): void { this.#back = f }
  goBack(): void { this.#back() }
}
