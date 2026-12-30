import type { Browser, Token } from './browser.ts'

/** What stays on this device: a key that cannot be copied out of it, and a box that only the server opens and only with that key. */
export interface Kept {
  readonly keys: CryptoKeyPair
  readonly box: string
  /** The last word Google gave to put in a signature. */
  readonly nonce?: string
  /** How many seconds the clock of this device is behind. */
  readonly drift: number
}

/** `ended`: only the person can give another permission. `busy`: later. Anything else: this way is not working, use the other one. */
export class NotNow extends Error {
  readonly why: string
  constructor(why: string) { super(why); this.why = why }
}

const TOKEN = 'https://oauth2.googleapis.com/token', REVOKE = 'https://oauth2.googleapis.com/revoke'
const ES256 = { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' }

const base64 = (b: ArrayBuffer | Uint8Array): string => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const part = (x: object): string => base64(new TextEncoder().encode(JSON.stringify(x)))

interface Answer { token?: string; seconds?: number; kept?: string; nonce?: string; error?: string; now?: number }

export type Keeper = ReturnType<typeof keeper>

/**
 * Staying signed in for longer than an hour, through our server: it is the only one that can keep the secret Google asks for.
 * The long permission never gets here. What gets here is it closed in a box, useless without the key of this device.
 */
export function keeper(browser: Browser, server: string) {
  const at = server.replace(/\/+$/, '')

  /** The signature Google asks for (DPoP). The server checks it as well, so a copy of the box is worth nothing even to it. */
  async function sign(k: Omit<Kept, 'box'>, url: string, jti: string): Promise<string> {
    const { x, y } = await crypto.subtle.exportKey('jwk', k.keys.publicKey)
    const text = `${part({ typ: 'dpop+jwt', alg: 'ES256', jwk: { kty: 'EC', crv: 'P-256', x, y } })}.${part({ jti, htm: 'POST', htu: url, iat: Math.floor(browser.now() / 1000) + k.drift, ...(k.nonce && { nonce: k.nonce }) })}`
    return `${text}.${base64(await crypto.subtle.sign(ES256, k.keys.privateKey, new TextEncoder().encode(text)))}`
  }

  /** Asks, and when it is told the time or a new word it signs again, once for each. Returns also what it has learnt. */
  async function ask(path: string, k: Omit<Kept, 'box'>, url: string, body: object, jti = (): string => crypto.randomUUID()): Promise<{ a: Answer; k: Omit<Kept, 'box'> }> {
    for (let tries = 0; ; tries++) {
      let r: Response, a: Answer
      try {
        r = await browser.fetch(`${at}/sign-in/${path}`, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XmlHttpRequest' }, body: JSON.stringify({ ...body, proof: await sign(k, url, jti()) }), signal: AbortSignal.timeout(15_000) })
        a = r.status === 204 ? {} : await r.json() as Answer
      } catch { throw new NotNow('busy') }
      if (r.ok) return { a, k: a.nonce ? { ...k, nonce: a.nonce } : k }
      if (tries < 2 && a.error === 'clock' && a.now) k = { ...k, drift: a.now - Math.floor(browser.now() / 1000) }
      else if (tries < 2 && a.error === 'nonce' && a.nonce) k = { ...k, nonce: a.nonce }
      else throw new NotNow(a.error ?? 'busy')
    }
  }
  const token = (a: Answer): Token => { if (!a.token || !a.seconds) throw new NotNow('busy'); return { value: a.token, seconds: a.seconds } }

  return {
    /** Is this part of the server there? Asked before the tap, because it decides which window opens. */
    async on(): Promise<boolean> {
      try { return ((await (await browser.fetch(`${at}/`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(3_000) })).json()) as { signIn?: unknown }).signIn === true } catch { return false }
    },
    /** The code of Google's window becomes a permission for now and a box for later. `page`: it came back with the address instead. */
    async start(code: string, page = false): Promise<Token> {
      // a new key each time: the one of before goes away with its box
      const keys = await crypto.subtle.generateKey(ES256, false, ['sign', 'verify']) as CryptoKeyPair
      const label = base64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)))
      const { a, k } = await ask('start', { keys, drift: 0 }, TOKEN, { code, page }, () => label), t = token(a)
      await browser.box.set(a.kept ? { ...k, box: a.kept } : null)
      return t
    },
    /** Another hour, without asking anybody. `null` when there is nothing to renew. */
    async renew(): Promise<Token | null> {
      const kept = await browser.box.get()
      if (!kept) return null
      try {
        const { a, k } = await ask('renew', kept, TOKEN, { kept: kept.box }), t = token(a)
        await browser.box.set({ ...k, box: a.kept ?? kept.box })
        return t
      } catch (e) { if (e instanceof NotNow && e.why === 'ended') await browser.box.set(null); throw e }
    },
    /** From here it goes away anyway. True when Google has forgotten it as well, on every device. */
    async end(): Promise<boolean> {
      const kept = await browser.box.get()
      await browser.box.set(null)
      if (!kept) return false
      try { await ask('end', kept, REVOKE, { kept: kept.box }); return true } catch (e) { return e instanceof NotNow && e.why === 'ended' }
    },
    /** The person has signed in without the server: the box could be of another account. */
    forget: (): Promise<void> => browser.box.set(null),
  }
}
