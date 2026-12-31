import { createHash, randomBytes } from 'node:crypto'
import { from } from './device.ts'

export const CLAUDE = 'https://claude.example/oauth/client.json', BACK = 'https://claude.example/api/callback'
export const card = (more: object = {}): object => ({ client_id: CLAUDE, client_name: 'Claude', redirect_uris: [BACK], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', ...more })

type Said = Readonly<Record<string, string>>
/** An agent and the browser of the person who lets it in, as far as our server can tell. The rules are read from the specification, not from our code. */
export class Agent {
  readonly url: string
  readonly id: string
  readonly back: string
  readonly verifier = randomBytes(32).toString('base64url')
  cookie = ''
  access = ''
  refresh = ''
  constructor(url: string, id = CLAUDE, back = BACK) { this.url = url; this.id = id; this.back = back }

  question(more: Said = {}): string {
    return `${this.url}/agents/enter?${new URLSearchParams({ response_type: 'code', client_id: this.id, redirect_uri: this.back, code_challenge: createHash('sha256').update(this.verifier).digest('base64url'), code_challenge_method: 'S256', state: 'its-own', scope: 'spaces:read spaces:write', resource: `${this.url}/mcp`, ...more })}`
  }
  /** One step of the browser: it keeps the cookie and goes nowhere by itself. */
  async go(url: string, init: RequestInit = {}): Promise<Response> {
    const r = await fetch(url, { redirect: 'manual', ...init, headers: { 'CF-Connecting-IP': from.ip, 'Accept-Language': 'it-IT,it;q=0.9', ...(this.cookie && { Cookie: this.cookie }), ...(init.headers as Said | undefined) } })
    const c = r.headers.get('Set-Cookie'); if (c) this.cookie = c.split(';')[0]!
    return r
  }
  async answer(page: string, say: string): Promise<Response> {
    const ask = /name="ask" value="([^"]+)"/.exec(page)![1]!
    return this.go(`${this.url}/agents/enter`, { method: 'POST', body: new URLSearchParams({ ask, say }), headers: { Origin: 'null' } })
  }
  /** From the question to the window of the storage: where the person is sent. */
  async toWindow(say = 'write', more: Said = {}): Promise<URL> { const p = await (await this.go(this.question(more))).text(); return new URL((await this.answer(p, say)).headers.get('Location')!) }
  /** The storage sends the person back, and we send them to the agent. */
  async fromWindow(window: URL, answer: Said): Promise<URL> { return new URL((await this.go(`${window.searchParams.get('redirect_uri')}?${new URLSearchParams({ state: window.searchParams.get('state')!, ...answer })}`)).headers.get('Location')!) }

  async ask(path: string, body: Said): Promise<{ status: number; body: Record<string, unknown>; text: string }> {
    const r = await fetch(this.url + path, { method: 'POST', body: new URLSearchParams(body) }), text = await r.text()
    return { status: r.status, text, body: text ? JSON.parse(text) as Record<string, unknown> : {} }
  }
  use(code: string, more: Said = {}) { return this.ask('/agents/token', { grant_type: 'authorization_code', code, redirect_uri: this.back, client_id: this.id, code_verifier: this.verifier, resource: `${this.url}/mcp`, ...more }) }
  renew(refresh = this.refresh, more: Said = {}) { return this.ask('/agents/token', { grant_type: 'refresh_token', refresh_token: refresh, client_id: this.id, ...more }) }
  keep(b: Record<string, unknown>): void { this.access = String(b['access_token']); this.refresh = String(b['refresh_token']) }

  async enter(code: (back: string) => string, say = 'write'): Promise<this> {
    const w = await this.toWindow(say), to = await this.fromWindow(w, { code: code(w.searchParams.get('redirect_uri')!) }), t = await this.use(to.searchParams.get('code')!)
    if (t.status !== 200) throw new Error(`not in: ${t.text}`)
    this.keep(t.body); return this
  }

  #n = 0
  /** As the agents of before 2026 talk: the ones that exist today. */
  async say(method: string, params?: object, headers: Said = {}): Promise<{ status: number; headers: Headers; body: { result?: Record<string, unknown>; error?: { code: number; data?: unknown } } }> {
    const r = await fetch(`${this.url}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...(this.access && { Authorization: `Bearer ${this.access}` }), ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: ++this.#n, method, ...(params && { params }) }) }), text = await r.text()
    return { status: r.status, headers: r.headers, body: text ? JSON.parse(text) as object : {} }
  }
  async call<T = Record<string, unknown>>(name: string, args: object = {}): Promise<T> {
    const r = await this.say('tools/call', { name, arguments: args }), c = r.body.result?.['content'] as { text: string }[] | undefined
    if (!c) throw new Error(`${r.status} ${JSON.stringify(r.body)}`)
    if (r.body.result?.['isError']) throw new Error(c[0]!.text)
    return JSON.parse(c[0]!.text) as T
  }
}
