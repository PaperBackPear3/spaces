import { fromBase64, sha256, text, utf8 } from '../bytes.ts'
import { Refusal } from '../refusal.ts'

/** How far the clock of a device may be, in seconds, before it is told the right time. */
const DRIFT = 120

interface Expected {
  /** What the signature is for: it is good for that address and no other. */
  readonly url: string
  /** The code it goes with. Without one, any label will do as long as it is there. */
  readonly code?: string
  /** Seconds. */
  readonly now: number
}

/**
 * Checks that whoever asks holds the key of the device, and says which key it is.
 * It is the signature that Google itself wants (DPoP, RFC 9449): one is enough for both, first us and then them.
 */
export async function holder(proof: unknown, { url, code, now }: Expected): Promise<string> {
  const bad = new Refusal('bad')
  if (typeof proof !== 'string' || proof.length > 2048) throw bad
  const m = /^([\w-]+)\.([\w-]+)\.([\w-]+)$/.exec(proof)
  if (!m) throw bad
  let head: Record<string, unknown>, body: Record<string, unknown>, jwk: Record<string, unknown>, ok: boolean
  try {
    head = JSON.parse(text(fromBase64(m[1]!))) as Record<string, unknown>
    body = JSON.parse(text(fromBase64(m[2]!))) as Record<string, unknown>
    jwk = head['jwk'] as Record<string, unknown>
    if (head['typ'] !== 'dpop+jwt' || head['alg'] !== 'ES256' || jwk['kty'] !== 'EC' || jwk['crv'] !== 'P-256' || typeof jwk['x'] !== 'string' || typeof jwk['y'] !== 'string' || 'd' in jwk) throw bad
    const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk['x'], y: jwk['y'] }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, fromBase64(m[3]!), utf8(`${m[1]}.${m[2]}`))
  } catch { throw bad }
  if (!ok || body['htm'] !== 'POST' || body['htu'] !== url || typeof body['jti'] !== 'string' || body['jti'].length < 16) throw bad
  if (code !== undefined && body['jti'] !== await sha256(code)) throw bad
  if (typeof body['iat'] !== 'number') throw bad
  // after the signature: a stranger learns nothing, and a person with a wrong clock gets in at the second try
  if (Math.abs(body['iat'] - now) > DRIFT) throw new Refusal('clock', { now })
  // the name of a key, always the same for the same key (RFC 7638)
  return sha256(JSON.stringify({ crv: 'P-256', kty: 'EC', x: jwk['x'], y: jwk['y'] }))
}
