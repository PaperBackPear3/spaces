import { createHash, createPublicKey, verify, type webcrypto } from 'node:crypto'

const SCOPE = 'https://www.googleapis.com/auth/drive.file'
const sha = (s: string): string => createHash('sha256').update(s).digest('base64url')
const no = (error: string, status = 400, headers: Record<string, string> = {}): Response =>
  // Google says more than needed, and sometimes what was sent: none of it may come out of our server
  Response.json({ error, error_description: `leaked words about ${error} for anna@example.com 1//secret-refresh` }, { status, headers })

interface Permission { readonly user: string; readonly key: string | null; over: boolean }

/**
 * Google's sign-in, written from its pages (developers.google.com/identity/protocols/oauth2/web-server, read on 2026-12-29) and not from its behaviour.
 * It checks the signatures on its own, with another library, so that a mistake of ours is not repeated here.
 */
export class FakeGoogle {
  readonly client = { id: 'fake-client', secret: 'fake-client-secret' }
  /** Gives a short permission of this person: in the tests with Drive it comes from the fake Drive. */
  token: (user: string) => { value: string; seconds: number }
  readonly #codes = new Map<string, { user: string; back: string; scope: string }>()
  readonly permissions = new Map<string, Permission>()
  readonly #used = new Set<string>()
  nonce = 'nonce-0'
  /** What was asked, in order. */
  readonly log: { path: string; body: Record<string, string>; proof: string | null }[] = []
  /** The next answers, whatever is asked. */
  readonly next: (() => Response | Promise<Response>)[] = []
  /** What Google does with accounts that already said yes, when it is not asked to say it again. */
  withoutLong = false
  #n = 0
  constructor(token?: (user: string) => { value: string; seconds: number }) { this.token = token ?? ((u) => ({ value: `ya29.short-${u}-${++this.#n}`, seconds: 3600 })) }

  /** The person says yes in the window. */
  code(user: string, back: string, scope = SCOPE): string { const c = `4/code-${user}-${++this.#n}`; this.#codes.set(c, { user, back, scope }); return c }
  /** Seven days of a test project, six months, or the person who takes it away in their account. */
  finish(user: string): void { for (const p of this.permissions.values()) if (p.user === user) p.over = true }
  live(user: string): number { return [...this.permissions.values()].filter((p) => p.user === user && !p.over).length }

  readonly fetch = async (q: Request): Promise<Response> => {
    const path = new URL(q.url).pathname, body = Object.fromEntries(new URLSearchParams(await q.text())), proof = q.headers.get('DPoP')
    this.log.push({ path, body, proof })
    const planned = this.next.shift(); if (planned) return planned()
    if (path === '/revoke') {
      const p = this.permissions.get(body['token'] ?? '')
      if (!p || p.over) return no('invalid_token')
      this.finish(p.user); return Response.json({})
    }
    if (body['client_id'] !== this.client.id || body['client_secret'] !== this.client.secret) return no('invalid_client', 401)
    const key = proof === null ? null : this.#key(proof, body['code'])
    if (key instanceof Response) return key
    const headers = { 'DPoP-Nonce': this.nonce }
    if (body['grant_type'] === 'authorization_code') {
      const c = this.#codes.get(body['code'] ?? ''); this.#codes.delete(body['code'] ?? '')
      if (!c || c.back !== body['redirect_uri']) return no('invalid_grant')
      const refresh = `1//long-${c.user}-${++this.#n}`; if (!this.withoutLong) this.permissions.set(refresh, { user: c.user, key, over: false })
      const t = this.token(c.user)
      return Response.json({ access_token: t.value, expires_in: t.seconds, scope: c.scope, token_type: 'Bearer', ...(!this.withoutLong && { refresh_token: refresh }) }, { headers })
    }
    const p = this.permissions.get(body['refresh_token'] ?? '')
    if (!p || p.over || p.key !== key) return no('invalid_grant')
    const t = this.token(p.user)
    return Response.json({ access_token: t.value, expires_in: t.seconds, scope: SCOPE, token_type: 'Bearer' }, { headers })
  }

  #key(proof: string, code?: string): string | Response {
    const [h, b, s] = proof.split('.') as [string, string, string], head = JSON.parse(Buffer.from(h, 'base64url').toString()) as { typ: string; alg: string; jwk: webcrypto.JsonWebKey }, body = JSON.parse(Buffer.from(b, 'base64url').toString()) as Record<string, unknown>
    const good = head.typ === 'dpop+jwt' && head.alg === 'ES256' && body['htm'] === 'POST' && body['htu'] === 'https://oauth2.googleapis.com/token' && Math.abs(Number(body['iat']) - Date.now() / 1000) < 300
      && verify('sha256', Buffer.from(`${h}.${b}`), { key: createPublicKey({ key: head.jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'))
    if (!good || this.#used.has(String(body['jti'])) || (code !== undefined && body['jti'] !== sha(code))) return no('invalid_dpop_proof')
    if (code === undefined && body['nonce'] !== this.nonce) return no('use_dpop_nonce', 400, { 'DPoP-Nonce': this.nonce })
    this.#used.add(String(body['jti']))
    return sha(JSON.stringify({ crv: head.jwk.crv, kty: head.jwk.kty, x: head.jwk.x, y: head.jwk.y }))
  }
}
