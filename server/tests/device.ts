import { createHash, randomUUID, webcrypto } from 'node:crypto'

export const TOKEN = 'https://oauth2.googleapis.com/token', REVOKE = 'https://oauth2.googleapis.com/revoke'
export const PAGE = 'http://localhost:5173'
export const HEADERS = { Origin: PAGE, 'Content-Type': 'application/json', 'X-Requested-With': 'XmlHttpRequest' }
const part = (x: object): string => Buffer.from(JSON.stringify(x)).toString('base64url')
export const hash = (s: string): string => createHash('sha256').update(s).digest('base64url')

/** What signs for one device. The app's own is in src/storage/drive/keeper.ts: this one can also lie. */
export async function device() {
  const keys = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as webcrypto.CryptoKeyPair
  const { x, y } = await webcrypto.subtle.exportKey('jwk', keys.publicKey)
  return {
    /** Not secret: it is in every signature. */
    jwk: { kty: 'EC', crv: 'P-256', x, y },
    async sign(body: object = {}, head: object = {}): Promise<string> {
      const t = `${part({ typ: 'dpop+jwt', alg: 'ES256', jwk: { kty: 'EC', crv: 'P-256', x, y }, ...head })}.${part({ jti: randomUUID(), htm: 'POST', htu: TOKEN, iat: Math.floor(Date.now() / 1000), ...body })}`
      return `${t}.${Buffer.from(await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, Buffer.from(t))).toString('base64url')}`
    },
  }
}
export type Device = Awaited<ReturnType<typeof device>>

/** Where requests come from. On Cloudflare it writes this header itself, and nobody else can. */
export const from = { ip: '192.0.2.1' }
let homes = 0
export const move = (): void => { from.ip = `198.51.${++homes >> 8}.${homes & 255}` }

export async function post(url: string, path: string, body: unknown, headers: Record<string, string> = HEADERS): Promise<{ status: number; body: Record<string, unknown>; headers: Headers; text: string }> {
  const r = await fetch(url + path, { method: 'POST', headers: { 'CF-Connecting-IP': from.ip, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }), text = await r.text()
  return { status: r.status, headers: r.headers, text, body: text ? JSON.parse(text) as Record<string, unknown> : {} }
}
